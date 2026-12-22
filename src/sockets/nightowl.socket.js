import { nightOwlStore } from "../modules/nightowl/nightowl.queue.js";
import {
  getNightOwlScheduleState,
  NIGHTOWL_CATEGORIES,
} from "../modules/nightowl/nightowl.schedule.js";

import { containsExternalLink } from "../utils/contentSafety.js";

import { hashSessionId, generateDisplayName, isValidSessionIdFormat } from "../modules/session/session.service.js";

const disconnectTimers = new Map();
const MESSAGE_WINDOW_MS = 10_000;
const MESSAGE_MAX = 10;

export const registerNightOwlHandlers = (io, socket) => {
  const rawSessionId = socket.handshake.auth?.sessionId || socket.handshake.headers["x-session-id"];
  const sessionId = typeof rawSessionId === "string" ? rawSessionId.trim() : "";
  const sessionHash = isValidSessionIdFormat(sessionId) ? hashSessionId(sessionId) : null;

  if (sessionHash) {
    socket.data.sessionHash = sessionHash;
    socket.data.displayName = generateDisplayName(sessionHash);
    const pendingDisconnect = disconnectTimers.get(sessionHash);
    if (pendingDisconnect) { clearTimeout(pendingDisconnect); disconnectTimers.delete(sessionHash); }
    const existingRoom = nightOwlStore.updateSocketId(sessionHash, socket.id);
    if (existingRoom) {
      socket.join(existingRoom.roomId);
      socket.emit("nightowl:rejoined", {
        roomId: existingRoom.roomId,
        category: existingRoom.category,
        messages: existingRoom.messages,
      });
    }
  }

  socket.on("nightowl:queue:join", (data) => {
    const category = data && typeof data === "object" ? data.category : undefined;
    if (!socket.data.sessionHash) {
      socket.emit("nightowl:error", { message: "Valid session is required" });
      return;
    }

    const schedule = getNightOwlScheduleState(new Date());
    if (!schedule.canMatch) {
      socket.emit("nightowl:error", {
        message: "Night Owl matching is closed right now",
        phase: schedule.phase,
      });
      return;
    }

    if (!NIGHTOWL_CATEGORIES.includes(category)) {
      socket.emit("nightowl:error", { message: "Invalid Night Owl category" });
      return;
    }

    const result = nightOwlStore.enqueueOrMatch({
      category,
      sessionHash: socket.data.sessionHash,
      displayName: socket.data.displayName,
      socketId: socket.id,
    });

    if (result.status === "queued") {
      socket.emit("nightowl:queued", { category, position: result.position });
      return;
    }

    if (result.status === "already_in_room") {
      socket.join(result.room.roomId);
      socket.emit("nightowl:rejoined", { roomId: result.room.roomId, category: result.room.category, messages: result.room.messages });
      return;
    }
    const { room } = result;
    for (const user of room.users) {
      const partner = room.users.find((u) => u.sessionHash !== user.sessionHash);
      for (const socketId of (user.socketIds || [user.socketId])) {
        const peerSocket = io.sockets.sockets.get(socketId);
        if (peerSocket) peerSocket.join(room.roomId);
        io.to(socketId).emit("nightowl:matched", { roomId: room.roomId, category: room.category, partnerName: partner?.displayName || "Anonymous Owl" });
      }
    }
  });

  socket.on("nightowl:message", (data) => {
    const text = data && typeof data === "object" ? data.text : undefined;
    if (!socket.data.sessionHash) return;

    const now = Date.now();
    const rate = socket.data.messageRate || { startedAt: now, count: 0 };
    if (now - rate.startedAt >= MESSAGE_WINDOW_MS) { rate.startedAt = now; rate.count = 0; }
    rate.count += 1; socket.data.messageRate = rate;
    if (rate.count > MESSAGE_MAX) { socket.emit("nightowl:error", { message: "Message rate limit exceeded. Please slow down." }); return; }
    const cleanText = typeof text === "string" ? text.trim() : "";
    if (!cleanText || cleanText.length > 500) {
      socket.emit("nightowl:error", { message: "Message must be 1-500 characters" });
      return;
    }
    if (containsExternalLink(cleanText)) {
      socket.emit("nightowl:error", { message: "External links are not allowed" });
      return;
    }

    const added = nightOwlStore.addMessage(socket.data.sessionHash, cleanText);
    if (!added) {
      socket.emit("nightowl:error", { message: "You are not in an active Night Owl room" });
      return;
    }

    io.to(added.room.roomId).emit("nightowl:message", added.message);
  });

  socket.on("nightowl:typing", (isTyping = true) => {
    if (!socket.data.sessionHash) return;
    const room = nightOwlStore.getRoomBySession(socket.data.sessionHash);
    if (!room) return;
    socket.to(room.roomId).emit("nightowl:typing", {
      roomId: room.roomId,
      senderName: socket.data.displayName,
      isTyping: Boolean(isTyping),
    });
  });

  const handleLeaveOrSkip = (reason) => {
    if (!socket.data.sessionHash) return;
    const room = nightOwlStore.leaveRoom(socket.data.sessionHash);
    if (!room) return;

    io.to(room.roomId).emit("nightowl:ended", {
      roomId: room.roomId,
      reason,
    });
    io.in(room.roomId).socketsLeave(room.roomId);
  };

  socket.on("nightowl:skip", () => handleLeaveOrSkip("partner_skipped"));
  socket.on("nightowl:leave", () => handleLeaveOrSkip("partner_left"));

  socket.on("disconnect", () => {
    const sessionHash = socket.data.sessionHash;
    if (!sessionHash) return;
    const otherTabs = [...io.sockets.sockets.values()].some((candidate) => candidate.data.sessionHash === sessionHash);
    if (!otherTabs) nightOwlStore.removeFromQueue(sessionHash);
    const timer = setTimeout(() => {
      disconnectTimers.delete(sessionHash);
      const activeSockets = [...io.sockets.sockets.values()].filter((candidate) => candidate.data.sessionHash === sessionHash);
      if (activeSockets.length) return;
      const room = nightOwlStore.getRoomBySession(sessionHash);
      if (room) handleLeaveOrSkip("partner_disconnected");
    }, 20_000);
    disconnectTimers.set(sessionHash, timer);
  });
};