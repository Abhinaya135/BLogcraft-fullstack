import express from "express";
import bcrypt from "bcryptjs";
import db from "../db/index.js";
import { validate } from "../middleware/validate.js";
import { AppError } from "../middleware/errorHandler.js";
import {
  signToken,
  setAuthCookie,
  clearAuthCookie,
  requireAuth,
} from "../middleware/auth.js";
import { registerSchema, loginSchema } from "../schemas/auth.schema.js";

const router = express.Router();

const findUserByEmail = db.prepare("SELECT * FROM users WHERE email = ?");
const findSafeUserById = db.prepare(
  "SELECT id, name, email, role, created_at FROM users WHERE id = ?"
);
const insertUser = db.prepare(
  "INSERT INTO users (name, email, password_hash, created_at) VALUES (?, ?, ?, ?)"
);

router.post("/register", validate({ body: registerSchema }), async (req, res) => {
  const { name, email, password } = req.validated.body;

  const existing = findUserByEmail.get(email);
  if (existing) {
    throw new AppError(409, "An account with this email already exists");
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const now = new Date().toISOString();
  const info = insertUser.run(name, email, passwordHash, now);
  const user = findSafeUserById.get(info.lastInsertRowid);

  setAuthCookie(res, signToken(user));
  res.status(201).json({ user });
});

router.post("/login", validate({ body: loginSchema }), async (req, res) => {
  const { email, password } = req.validated.body;

  const userRow = findUserByEmail.get(email);
  if (!userRow) {
    throw new AppError(401, "Invalid email or password");
  }

  const isMatch = await bcrypt.compare(password, userRow.password_hash);
  if (!isMatch) {
    throw new AppError(401, "Invalid email or password");
  }

  const user = findSafeUserById.get(userRow.id);
  setAuthCookie(res, signToken(user));
  res.json({ user });
});

router.post("/logout", (req, res) => {
  clearAuthCookie(res);
  res.json({ ok: true });
});

router.get("/me", requireAuth, (req, res) => {
  res.json({ user: req.user });
});

export default router;
