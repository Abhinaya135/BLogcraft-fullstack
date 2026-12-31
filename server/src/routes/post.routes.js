import express from "express";
import db from "../db/index.js";
import { validate } from "../middleware/validate.js";
import { AppError } from "../middleware/errorHandler.js";
import { requireAuth, optionalAuth } from "../middleware/auth.js";
import {
  postIdParamSchema,
  listPostsQuerySchema,
  createPostSchema,
  updatePostSchema,
} from "../schemas/post.schema.js";

const router = express.Router();

function deriveSummary(content, providedSummary) {
  if (providedSummary && providedSummary.trim().length > 0) {
    return providedSummary.trim();
  }
  const compact = content.replace(/\s+/g, " ").trim();
  return compact.length > 180 ? `${compact.slice(0, 177).trimEnd()}...` : compact;
}

function attachTags(posts) {
  if (!posts.length) return [];
  const ids = posts.map((p) => p.id);
  const placeholders = ids.map(() => "?").join(",");
  const rows = db
    .prepare(
      `
      SELECT pt.post_id, t.id, t.name, t.slug
      FROM post_tags pt
      JOIN tags t ON t.id = pt.tag_id
      WHERE pt.post_id IN (${placeholders})
      ORDER BY t.name COLLATE NOCASE ASC
      `
    )
    .all(...ids);

  const tagsByPostId = new Map();
  for (const row of rows) {
    if (!tagsByPostId.has(row.post_id)) {
      tagsByPostId.set(row.post_id, []);
    }
    tagsByPostId.get(row.post_id).push({
      id: row.id,
      name: row.name,
      slug: row.slug,
    });
  }

  return posts.map((post) => ({
    id: post.id,
    title: post.title,
    summary: post.summary,
    content: post.content,
    status: post.status,
    published_at: post.published_at,
    created_at: post.created_at,
    updated_at: post.updated_at,
    author: {
      id: post.author_id,
      name: post.author_name,
    },
    tags: tagsByPostId.get(post.id) || [],
  }));
}

function verifyTagIds(tagIds) {
  const uniqueIds = [...new Set(tagIds)];
  if (uniqueIds.length === 0) return [];
  const placeholders = uniqueIds.map(() => "?").join(",");
  const found = db
    .prepare(`SELECT id FROM tags WHERE id IN (${placeholders})`)
    .all(...uniqueIds);
  if (found.length !== uniqueIds.length) {
    throw new AppError(400, "One or more selected tags do not exist");
  }
  return uniqueIds;
}

const getPostRowById = db.prepare(`
  SELECT p.*, u.name AS author_name
  FROM posts p
  JOIN users u ON u.id = p.author_id
  WHERE p.id = ?
`);

const getRawPostById = db.prepare("SELECT * FROM posts WHERE id = ?");

const insertPostStmt = db.prepare(`
  INSERT INTO posts (author_id, title, summary, content, status, published_at, created_at, updated_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?)
`);

const insertPostTagStmt = db.prepare(
  "INSERT INTO post_tags (post_id, tag_id) VALUES (?, ?)"
);

const deletePostTagsStmt = db.prepare("DELETE FROM post_tags WHERE post_id = ?");
const deletePostStmt = db.prepare("DELETE FROM posts WHERE id = ?");

const updatePostStmt = db.prepare(`
  UPDATE posts
  SET title = ?, summary = ?, content = ?, status = ?, published_at = ?, updated_at = ?
  WHERE id = ?
`);

const publishPostStmt = db.prepare(`
  UPDATE posts
  SET status = 'published', published_at = COALESCE(published_at, ?), updated_at = ?
  WHERE id = ?
`);

// GET /api/posts - Public list of published posts
router.get("/", validate({ query: listPostsQuerySchema }), (req, res) => {
  const { tag, search, page, limit } = req.validated.query;
  const conditions = ["p.status = 'published'"];
  const params = [];

  if (tag) {
    conditions.push(`
      EXISTS (
        SELECT 1 FROM post_tags pt
        JOIN tags t ON t.id = pt.tag_id
        WHERE pt.post_id = p.id
          AND (t.slug = ? OR t.name = ? COLLATE NOCASE)
      )
    `);
    params.push(tag.toLowerCase(), tag);
  }

  if (search) {
    const like = `%${search}%`;
    conditions.push(
      "(p.title LIKE ? OR p.summary LIKE ? OR p.content LIKE ?)"
    );
    params.push(like, like, like);
  }

  const whereClause = `WHERE ${conditions.join(" AND ")}`;

  const totalRow = db
    .prepare(`SELECT COUNT(*) AS count FROM posts p ${whereClause}`)
    .get(...params);
  const total = totalRow.count;
  const offset = (page - 1) * limit;

  const rows = db
    .prepare(
      `
      SELECT p.*, u.name AS author_name
      FROM posts p
      JOIN users u ON u.id = p.author_id
      ${whereClause}
      ORDER BY p.published_at DESC, p.id DESC
      LIMIT ? OFFSET ?
      `
    )
    .all(...params, limit, offset);

  res.json({
    posts: attachTags(rows),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  });
});

// GET /api/posts/mine - Authenticated user's drafts & published posts
// Registered before /:id so Express does not treat "mine" as a post id.
router.get("/mine", requireAuth, (req, res) => {
  const rows = db
    .prepare(
      `
      SELECT p.*, u.name AS author_name
      FROM posts p
      JOIN users u ON u.id = p.author_id
      WHERE p.author_id = ?
      ORDER BY p.updated_at DESC, p.id DESC
      `
    )
    .all(req.user.id);

  res.json({ posts: attachTags(rows) });
});

// GET /api/posts/:id - Published posts for everyone; drafts for author only
router.get(
  "/:id",
  optionalAuth,
  validate({ params: postIdParamSchema }),
  (req, res) => {
    const { id } = req.validated.params;
    const row = getPostRowById.get(id);

    if (!row) {
      throw new AppError(404, "Post not found");
    }

    if (row.status === "draft" && (!req.user || req.user.id !== row.author_id)) {
      throw new AppError(404, "Post not found");
    }

    const [post] = attachTags([row]);
    res.json({ post });
  }
);

// POST /api/posts - Create a new post (logged-in users)
router.post("/", requireAuth, validate({ body: createPostSchema }), (req, res) => {
  const { title, summary, content, status, tagIds } = req.validated.body;
  const validTagIds = verifyTagIds(tagIds);
  const now = new Date().toISOString();
  const finalSummary = deriveSummary(content, summary);
  const publishedAt = status === "published" ? now : null;

  const createTx = db.transaction(() => {
    const info = insertPostStmt.run(
      req.user.id,
      title,
      finalSummary,
      content,
      status,
      publishedAt,
      now,
      now
    );
    const postId = info.lastInsertRowid;
    for (const tagId of validTagIds) {
      insertPostTagStmt.run(postId, tagId);
    }
    return postId;
  });

  const postId = createTx();
  const [post] = attachTags([getPostRowById.get(postId)]);
  res.status(201).json({ post });
});

// PUT /api/posts/:id - Update a post (author only)
router.put(
  "/:id",
  requireAuth,
  validate({ params: postIdParamSchema, body: updatePostSchema }),
  (req, res) => {
    const { id } = req.validated.params;
    const existing = getRawPostById.get(id);

    if (!existing) {
      throw new AppError(404, "Post not found");
    }

    if (existing.author_id !== req.user.id) {
      throw new AppError(403, "You can only edit your own posts");
    }

    const updates = req.validated.body;
    const validTagIds =
      updates.tagIds !== undefined ? verifyTagIds(updates.tagIds) : undefined;

    const nextTitle = updates.title ?? existing.title;
    const nextContent = updates.content ?? existing.content;
    const nextSummary =
      updates.summary !== undefined
        ? deriveSummary(nextContent, updates.summary)
        : updates.content !== undefined && existing.summary.endsWith("...")
          ? deriveSummary(nextContent)
          : existing.summary;
    const nextStatus = updates.status ?? existing.status;
    const now = new Date().toISOString();
    const nextPublishedAt =
      nextStatus === "published" ? existing.published_at || now : existing.published_at;

    const updateTx = db.transaction(() => {
      updatePostStmt.run(
        nextTitle,
        nextSummary,
        nextContent,
        nextStatus,
        nextPublishedAt,
        now,
        id
      );
      if (validTagIds !== undefined) {
        deletePostTagsStmt.run(id);
        for (const tagId of validTagIds) {
          insertPostTagStmt.run(id, tagId);
        }
      }
    });

    updateTx();
    const [post] = attachTags([getPostRowById.get(id)]);
    res.json({ post });
  }
);

// DELETE /api/posts/:id - Delete a post (author only)
router.delete(
  "/:id",
  requireAuth,
  validate({ params: postIdParamSchema }),
  (req, res) => {
    const { id } = req.validated.params;
    const existing = getRawPostById.get(id);

    if (!existing) {
      throw new AppError(404, "Post not found");
    }

    if (existing.author_id !== req.user.id) {
      throw new AppError(403, "You can only delete your own posts");
    }

    deletePostStmt.run(id);
    res.status(204).end();
  }
);

// PATCH /api/posts/:id/publish - Publish a draft post (author only)
router.patch(
  "/:id/publish",
  requireAuth,
  validate({ params: postIdParamSchema }),
  (req, res) => {
    const { id } = req.validated.params;
    const existing = getRawPostById.get(id);

    if (!existing) {
      throw new AppError(404, "Post not found");
    }

    if (existing.author_id !== req.user.id) {
      throw new AppError(403, "You can only publish your own posts");
    }

    const now = new Date().toISOString();
    publishPostStmt.run(now, now, id);
    const [post] = attachTags([getPostRowById.get(id)]);
    res.json({ post });
  }
);

export default router;
