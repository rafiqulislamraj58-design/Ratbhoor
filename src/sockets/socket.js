import { Server } from "socket.io";
import { registerNightOwlHandlers } from "./nightowl.socket.js";
import { nightOwlStore } from "../modules/nightowl/nightowl.queue.js";
import { getNightOwlScheduleState } from "../modules/nightowl/nightowl.schedule.js";

let ioInstance = null;
let scheduleTicker = null;
let lastPhase = null;
let closingNoticeSentForMinute = null;
let globalVoteTimer = null;
let pendingGlobalVote = null;

export const initSocket = (httpServer, allowedOrigins) => {
  const origins = (Array.isArray(allowedOrigins) ? allowedOrigins : String(allowedOrigins || "http://localhost:5173").split(",")).map((item) => item.trim()).filter(Boolean);
  ioInstance = new Server(httpServer, {
    cors: {
      origin: (origin, callback) => { if (!origin || origins.includes(origin)) return callback(null, true); return callback(new Error("Not allowed by CORS")); },
      credentials: true,
    },
  });

  ioInstance.on("connection", (socket) => {
    const pollRoomEvents = { startedAt: Date.now(), count: 0 };
    const allowPollRoomEvent = () => {
      const now = Date.now();
      if (now - pollRoomEvents.startedAt >= 10_000) { pollRoomEvents.startedAt = now; pollRoomEvents.count = 0; }
      pollRoomEvents.count += 1;
      return pollRoomEvents.count <= 30;
    };
    socket.on("poll:join", (pollId) => {
      if (!allowPollRoomEvent() || typeof pollId !== "string" || !/^[a-f\d]{24}$/i.test(pollId.trim())) return;
      socket.join(`poll:${pollId.trim()}`);
    });

    socket.on("poll:leave", (pollId) => {
      if (!allowPollRoomEvent() || typeof pollId !== "string" || !/^[a-f\d]{24}$/i.test(pollId.trim())) return;
      socket.leave(`poll:${pollId.trim()}`);
    });

    registerNightOwlHandlers(ioInstance, socket);
  });

  if (!scheduleTicker) {
    scheduleTicker = setInterval(() => {
      const now = new Date();
      const state = getNightOwlScheduleState(now);
      const minuteKey = now.toISOString().slice(0, 16);

      if (state.phase === "closing" && closingNoticeSentForMinute !== minuteKey) {
        closingNoticeSentForMinute = minuteKey;
        ioInstance.emit("nightowl:closing", {
          secondsRemaining: state.secondsUntilNextPhase,
        });
      }

      if (lastPhase === "closing" && state.phase === "closed") {
        nightOwlStore.clearAllRamState();
        ioInstance.emit("nightowl:closed", {
          wipedAt: now.toISOString(),
        });
      }

      if (lastPhase !== state.phase) {
        lastPhase = state.phase;
        ioInstance.emit("nightowl:phase", state);
      }
    }, 1000);
  }

  return ioInstance;
};

export const getIO = () => ioInstance;

export const emitPollVoteUpdated = (poll) => {
  if (!ioInstance || !poll?.id) return;
  ioInstance.to(`poll:${poll.id}`).emit("poll:results", {
    pollId: poll.id,
    totalVotes: poll.totalVotes,
    options: poll.options,
  });
  pendingGlobalVote = { pollId: poll.id, totalVotes: poll.totalVotes };
  if (!globalVoteTimer) {
    globalVoteTimer = setTimeout(() => {
      if (pendingGlobalVote) ioInstance?.emit("poll:vote", pendingGlobalVote);
      pendingGlobalVote = null;
      globalVoteTimer = null;
    }, 250);
  }
};

export const emitDiscussionNew = (pollId, comment) => {
  if (!ioInstance || !pollId) return;
  ioInstance.to(`poll:${pollId}`).emit("discussion:new", {
    pollId,
    comment,
  });
};