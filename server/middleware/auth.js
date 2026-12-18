const crypto = require("crypto");
const User = require("../models/User");

const SESSION_LIFETIME_MS = 8 * 60 * 60 * 1000;
const sessions = new Map();

function issueSession(userId) {
  const now = Date.now();

  for (const [token, session] of sessions) {
    if (session.expiresAt <= now) {
      sessions.delete(token);
    }
  }

  const token = crypto.randomBytes(32).toString("hex");
  sessions.set(token, {
    userId: String(userId),
    expiresAt: now + SESSION_LIFETIME_MS,
  });

  return token;
}

async function requireAuth(req, res, next) {
  const authorization = req.get("Authorization") || "";
  const match = authorization.match(/^Bearer\s+(.+)$/i);

  if (!match) {
    return res.status(401).json({ message: "Authentication required." });
  }

  const token = match[1];
  const session = sessions.get(token);

  if (!session || session.expiresAt <= Date.now()) {
    sessions.delete(token);
    return res.status(401).json({ message: "Session is invalid or expired." });
  }

  try {
    const user = await User.findById(session.userId);

    if (!user) {
      sessions.delete(token);
      return res.status(401).json({ message: "The account no longer exists." });
    }

    req.authenticatedUser = user;
    return next();
  } catch (error) {
    console.error("Authentication error:", error);
    return res.status(500).json({ message: "Unable to verify the session." });
  }
}

function requireAdmin(req, res, next) {
  if (!req.authenticatedUser) {
    return res.status(401).json({ message: "Authentication required." });
  }

  if (req.authenticatedUser.role !== "admin") {
    return res.status(403).json({ message: "Administrator access required." });
  }

  return next();
}

module.exports = { issueSession, requireAuth, requireAdmin };
