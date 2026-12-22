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

const normalizeOrigins = (allowedOrigins) => {
  const rawList = Array.isArray(allowedOrigins)
    ? allowedOrigins
    : String(allowedOrigins || "http://localhost:5173").split(",");

  return rawList
    .map((item) => item.trim().replace(/\/+$/, ""))
    .filter(Boolean);
};

export const initSocket = (httpServer, allowedOrigins) => {
  if (!httpServer) {
    throw new Error("initSocket requires a valid HTTP server instance");
  }

  const origins = normalizeOrigins(allowedOrigins);
  const isProd = process.env.NODE_ENV === "production";

  if (!isProd) {
    console.log("[socket] Allowed origins:", origins);
  }

  ioInstance = new Server(httpServer, {
    path: "/socket.io",
    cors: {
      origin: (origin, callback) => {
        // Non-browser / health-check / SSR requests often have no Origin header
        if (!origin) return callback(null, true);

        const cleanOrigin = origin.trim().replace(/\/+$/, "");
        if (origins.includes("*") || origins.includes(cleanOrigin)) {
          return callback(null, true);
        }

        console.warn("[socket] Blocked origin:", origin, "Allowed:", origins);
        return callback(null, false);
      },
      credentials: true,
    },
    // Keep polling enabled by default so Render/proxies can negotiate transport reliably
    pingTimeout: 20_000,
    pingInterval: 25_000,
  });

  ioInstance.engine.on("connection_error", (err) => {
    console.error("[socket.io engine error]", {
      code: err.code,
      message: err.message,
      context: err.context,
    });
  });

  ioInstance.on("connection", (socket) => {
    const pollRoomEvents = { startedAt: Date.now(), count: 0 };
    const allowPollRoomEvent = () => {
      const now = Date.now();
      if (now - pollRoomEvents.startedAt >= 10_000) {
        pollRoomEvents.startedAt = now;
        pollRoomEvents.count = 0;
      }
      pollRoomEvents.count += 1;
      return pollRoomEvents.count <= 30;
    };

    socket.on("poll:join", (pollId) => {
      if (
        !allowPollRoomEvent() ||
        typeof pollId !== "string" ||
        !/^[a-f\d]{24}$/i.test(pollId.trim())
      ) {
        return;
      }
      socket.join(`poll:${pollId.trim()}`);
    });

    socket.on("poll:leave", (pollId) => {
      if (
        !allowPollRoomEvent() ||
        typeof pollId !== "string" ||
        !/^[a-f\d]{24}$/i.test(pollId.trim())
      ) {
        return;
      }
      socket.leave(`poll:${pollId.trim()}`);
    });

    registerNightOwlHandlers(ioInstance, socket);
  });

  if (!scheduleTicker) {
    scheduleTicker = setInterval(() => {
      if (!ioInstance) return;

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
  const pollId = poll?.id || poll?._id?.toString();
  if (!ioInstance || !pollId) return;

  ioInstance.to(`poll:${pollId}`).emit("poll:results", {
    pollId,
    totalVotes: poll.totalVotes,
    options: poll.options,
  });

  pendingGlobalVote = { pollId, totalVotes: poll.totalVotes };
  if (!globalVoteTimer) {
    globalVoteTimer = setTimeout(() => {
      if (pendingGlobalVote && ioInstance) {
        ioInstance.emit("poll:vote", pendingGlobalVote);
      }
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
