import crypto from "crypto";

const MAX_RECENT_PARTNERS = 5;
const MAX_ROOM_MESSAGES = 100;

class NightOwlMemoryStore {
  constructor() {
    this.queues = new Map(); // category -> Array<{ sessionHash, displayName, socketId, joinedAt }>
    this.rooms = new Map(); // roomId -> { roomId, category, users: [{ sessionHash, displayName, socketId }], messages: [], createdAt }
    this.sessionToRoom = new Map(); // sessionHash -> roomId
    this.recentPartners = new Map(); // sessionHash -> Array<partnerHash>
  }

  _rememberPartner(userHash, partnerHash) {
    const list = this.recentPartners.get(userHash) || [];
    const filtered = list.filter((h) => h !== partnerHash);
    filtered.push(partnerHash);
    if (filtered.length > MAX_RECENT_PARTNERS) {
      filtered.shift();
    }
    this.recentPartners.set(userHash, filtered);
  }

  _wasRecentPartner(userHash, partnerHash) {
    const list = this.recentPartners.get(userHash) || [];
    return list.includes(partnerHash);
  }

  removeFromQueue(sessionHash) {
    for (const [category, entries] of this.queues.entries()) {
      const next = entries.filter((e) => e.sessionHash !== sessionHash);
      if (next.length > 0) {
        this.queues.set(category, next);
      } else {
        this.queues.delete(category);
      }
    }
  }

  updateSocketId(sessionHash, socketId) {
    for (const entries of this.queues.values()) {
      for (const entry of entries) {
        if (entry.sessionHash === sessionHash) {
          entry.socketIds = [...new Set([...(entry.socketIds || [entry.socketId]), socketId])];
        }
      }
    }

    const roomId = this.sessionToRoom.get(sessionHash);
    if (!roomId) return null;
    const room = this.rooms.get(roomId);
    if (!room) return null;

    for (const user of room.users) {
      if (user.sessionHash === sessionHash) {
        user.socketIds = [...new Set([...(user.socketIds || [user.socketId]), socketId])];
      }
    }
    return room;
  }

  enqueueOrMatch({ category, sessionHash, displayName, socketId }) {
    if (this.sessionToRoom.has(sessionHash)) {
      return { status: "already_in_room", room: this.rooms.get(this.sessionToRoom.get(sessionHash)) };
    }

    // A second browser tab for the same session joins the existing queue entry.
    const existingQueue = this.queues.get(category) || [];
    const existingEntry = existingQueue.find(entry => entry.sessionHash === sessionHash);
    if (existingEntry) {
      existingEntry.socketIds = [...new Set([...(existingEntry.socketIds || [existingEntry.socketId]), socketId])];
      existingEntry.socketId = socketId;
      return { status: "queued", position: existingQueue.indexOf(existingEntry) + 1 };
    }
    this.removeFromQueue(sessionHash);

    const queue = this.queues.get(category) || [];
    const candidateIndex = queue.findIndex(
      (entry) =>
        entry.sessionHash !== sessionHash &&
        !this._wasRecentPartner(sessionHash, entry.sessionHash) &&
        !this._wasRecentPartner(entry.sessionHash, sessionHash)
    );

    if (candidateIndex !== -1) {
      const [partner] = queue.splice(candidateIndex, 1);
      if (queue.length > 0) {
        this.queues.set(category, queue);
      } else {
        this.queues.delete(category);
      }

      const roomId = `no_${crypto.randomBytes(8).toString("hex")}`;
      const room = {
        roomId,
        category,
        users: [
          { sessionHash: partner.sessionHash, displayName: partner.displayName, socketId: partner.socketId, socketIds: partner.socketIds || [partner.socketId] },
          { sessionHash, displayName, socketId, socketIds: [socketId] },
        ],
        messages: [],
        createdAt: new Date().toISOString(),
      };

      this.rooms.set(roomId, room);
      this.sessionToRoom.set(partner.sessionHash, roomId);
      this.sessionToRoom.set(sessionHash, roomId);

      this._rememberPartner(partner.sessionHash, sessionHash);
      this._rememberPartner(sessionHash, partner.sessionHash);

      return { status: "matched", room };
    }

    queue.push({ sessionHash, displayName, socketId, socketIds: [socketId], joinedAt: Date.now() });
    this.queues.set(category, queue);
    return { status: "queued", position: queue.length };
  }

  getRoomBySession(sessionHash) {
    const roomId = this.sessionToRoom.get(sessionHash);
    if (!roomId) return null;
    return this.rooms.get(roomId) || null;
  }

  addMessage(sessionHash, text) {
    const room = this.getRoomBySession(sessionHash);
    if (!room) return null;

    const sender = room.users.find((u) => u.sessionHash === sessionHash);
    if (!sender) return null;

    const message = {
      id: crypto.randomBytes(6).toString("hex"),
      roomId: room.roomId,
      senderName: sender.displayName,
      text,
      sentAt: new Date().toISOString(),
    };

    room.messages.push(message);
    if (room.messages.length > MAX_ROOM_MESSAGES) {
      room.messages.shift();
    }

    return { room, message };
  }

  leaveRoom(sessionHash) {
    this.removeFromQueue(sessionHash);

    const roomId = this.sessionToRoom.get(sessionHash);
    if (!roomId) return null;

    const room = this.rooms.get(roomId);
    this.rooms.delete(roomId);

    if (room) {
      for (const user of room.users) {
        this.sessionToRoom.delete(user.sessionHash);
      }
    } else {
      this.sessionToRoom.delete(sessionHash);
    }

    return room || null;
  }

  getQueueCounts() {
    const counts = {};
    for (const [category, entries] of this.queues.entries()) {
      counts[category] = entries.length;
    }
    return counts;
  }

  getStats() {
    return {
      waitingUsers: Array.from(this.queues.values()).reduce((sum, list) => sum + list.length, 0),
      activeRooms: this.rooms.size,
      queues: this.getQueueCounts(),
    };
  }

  clearAllRamState() {
    this.queues.clear();
    this.rooms.clear();
    this.sessionToRoom.clear();
    this.recentPartners.clear();
  }
}

export const nightOwlStore = new NightOwlMemoryStore();