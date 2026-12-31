import jwt from "jsonwebtoken";
import db from "../db/index.js";
import env from "../config/env.js";

export const COOKIE_NAME = "token";

const findUserById = db.prepare(
  "SELECT id, name, email, role, created_at FROM users WHERE id = ?"
);

function getCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: env.NODE_ENV === "production",
    path: "/",
  };
}

export function signToken(user) {
  return jwt.sign({ sub: user.id, role: user.role }, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN,
  });
}

export function setAuthCookie(res, token) {
  res.cookie(COOKIE_NAME, token, {
    ...getCookieOptions(),
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

export function clearAuthCookie(res) {
  res.clearCookie(COOKIE_NAME, getCookieOptions());
}

function loadUserFromRequest(req) {
  const token = req.cookies && req.cookies[COOKIE_NAME];
  if (!token) return null;

  try {
    const payload = jwt.verify(token, env.JWT_SECRET);
    const userId = Number(payload.sub);
    if (!Number.isInteger(userId) || userId <= 0) return null;
    return findUserById.get(userId) || null;
  } catch {
    return null;
  }
}

export function requireAuth(req, res, next) {
  const user = loadUserFromRequest(req);
  if (!user) {
    return res.status(401).json({ error: "Authentication required" });
  }
  req.user = user;
  next();
}

export function optionalAuth(req, res, next) {
  req.user = loadUserFromRequest(req);
  next();
}
