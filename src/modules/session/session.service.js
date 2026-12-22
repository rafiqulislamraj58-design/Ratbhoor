import crypto from "crypto";

const ADJECTIVES = ["Silent", "Quiet", "Midnight", "Calm", "Wandering", "Shadow", "Misty", "Nova"];
const NOUNS = ["Owl", "Fox", "Crow", "Moth", "Wolf", "Lynx", "Raven", "Hawk"];
const TOKEN_BYTES = 16;
const SIGNATURE_BYTES = 16;

const getSecret = () => {
  const secret = process.env.SESSION_HASH_SECRET;
  if (!secret || secret.length < 32) throw new Error("SESSION_HASH_SECRET must be set to at least 32 characters");
  return secret;
};

const sign = (randomHex) => crypto.createHmac("sha256", getSecret()).update(randomHex).digest("hex").slice(0, SIGNATURE_BYTES * 2);

export const generateSessionId = () => {
  const randomHex = crypto.randomBytes(TOKEN_BYTES).toString("hex");
  return `${randomHex}${sign(randomHex)}`;
};

export const isValidSessionIdFormat = (sessionId) => {
  if (typeof sessionId !== "string" || !/^[a-f0-9]{64}$/.test(sessionId)) return false;
  try {
    const randomHex = sessionId.slice(0, TOKEN_BYTES * 2);
    const supplied = Buffer.from(sessionId.slice(TOKEN_BYTES * 2), "hex");
    const expected = Buffer.from(sign(randomHex), "hex");
    return supplied.length === expected.length && crypto.timingSafeEqual(supplied, expected);
  } catch {
    return false;
  }
};

export const hashSessionId = (sessionId) => {
  if (!isValidSessionIdFormat(sessionId)) throw new Error("Invalid signed session token");
  return crypto.createHmac("sha256", getSecret()).update(sessionId).digest("hex");
};

export const generateDisplayName = (sessionHash) => {
  const adjIndex = parseInt(sessionHash.slice(0, 2), 16) % ADJECTIVES.length;
  const nounIndex = parseInt(sessionHash.slice(2, 4), 16) % NOUNS.length;
  const tagNum = (parseInt(sessionHash.slice(4, 8), 16) % 90) + 10;
  return `${ADJECTIVES[adjIndex]} ${NOUNS[nounIndex]} #${tagNum}`;
};
