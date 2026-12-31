import express from "express";
import db from "../db/index.js";
import { validate } from "../middleware/validate.js";
import { AppError } from "../middleware/errorHandler.js";
import { requireAuth } from "../middleware/auth.js";
import {
  tagIdParamSchema,
  createTagSchema,
  updateTagSchema,
} from "../schemas/tag.schema.js";

const router = express.Router();

function toSlug(name) {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

const listTagsStmt = db.prepare(`
  SELECT
    t.id,
    t.name,
    t.slug,
    t.created_by,
    t.created_at,
    COUNT(CASE WHEN p.status = 'published' THEN 1 END) AS post_count
  FROM tags t
  LEFT JOIN post_tags pt ON pt.tag_id = t.id
  LEFT JOIN posts p ON p.id = pt.post_id
  GROUP BY t.id
  ORDER BY t.name COLLATE NOCASE ASC
`);

const findTagById = db.prepare("SELECT * FROM tags WHERE id = ?");
const findDuplicateTag = db.prepare(
  "SELECT id FROM tags WHERE (name = ? COLLATE NOCASE OR slug = ?) AND id != ?"
);
const insertTag = db.prepare(
  "INSERT INTO tags (name, slug, created_by, created_at) VALUES (?, ?, ?, ?)"
);
const updateTagStmt = db.prepare("UPDATE tags SET name = ?, slug = ? WHERE id = ?");
const deleteTagStmt = db.prepare("DELETE FROM tags WHERE id = ?");

function canManageTag(tag, user) {
  return user.role === "admin" || (tag.created_by !== null && tag.created_by === user.id);
}

router.get("/", (req, res) => {
  const tags = listTagsStmt.all();
  res.json({ tags });
});

router.post("/", requireAuth, validate({ body: createTagSchema }), (req, res) => {
  const { name } = req.validated.body;
  const slug = toSlug(name);

  if (!slug) {
    throw new AppError(400, "Tag name must contain at least one letter or number");
  }

  const existing = findDuplicateTag.get(name, slug, 0);
  if (existing) {
    throw new AppError(409, "A tag with this name already exists");
  }

  const now = new Date().toISOString();
  const info = insertTag.run(name, slug, req.user.id, now);
  const tag = findTagById.get(info.lastInsertRowid);
  res.status(201).json({ tag: { ...tag, post_count: 0 } });
});

router.put(
  "/:id",
  requireAuth,
  validate({ params: tagIdParamSchema, body: updateTagSchema }),
  (req, res) => {
    const { id } = req.validated.params;
    const { name } = req.validated.body;

    const existing = findTagById.get(id);
    if (!existing) {
      throw new AppError(404, "Tag not found");
    }

    if (!canManageTag(existing, req.user)) {
      throw new AppError(403, "You do not have permission to edit this tag");
    }

    const slug = toSlug(name);
    if (!slug) {
      throw new AppError(400, "Tag name must contain at least one letter or number");
    }

    const duplicate = findDuplicateTag.get(name, slug, id);
    if (duplicate) {
      throw new AppError(409, "A tag with this name already exists");
    }

    updateTagStmt.run(name, slug, id);
    const updated = findTagById.get(id);
    res.json({ tag: updated });
  }
);

router.delete(
  "/:id",
  requireAuth,
  validate({ params: tagIdParamSchema }),
  (req, res) => {
    const { id } = req.validated.params;

    const existing = findTagById.get(id);
    if (!existing) {
      throw new AppError(404, "Tag not found");
    }

    if (!canManageTag(existing, req.user)) {
      throw new AppError(403, "You do not have permission to delete this tag");
    }

    deleteTagStmt.run(id);
    res.status(204).end();
  }
);

export default router;
