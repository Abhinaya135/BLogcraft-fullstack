# BlogCraft – Week 2 Planning

> Synchronized with [plan.md](../plan.md). Follows project rules in `.agent/rules.md` and scope in [project-brief.md](../project-brief.md) (**Technology, Education and Lifestyle** blog for students and general readers).

## 1. Confirmed Week 2 Decisions
| Area | Decision | Notes |
|---|---|---|
| **Database & ORM** | **SQLite + Prisma** | Zero-setup local DB (`*.db` ignored in `.gitignore`). Verify `PRAGMA foreign_keys = 1`. Because SQLite lacks native SQL enums, `User.role`, `Post.status` and `Post.deletionType` are stored as `String` columns validated in Zod and backend logic. |
| **Editor Format** | **Markdown toolbar with live preview** | Stores **raw Markdown** (never HTML-sanitized on raw input). Parsed HTML is allowlist-sanitized on backend when needed and via `marked` + **DOMPurify** on frontend. |
| **Admin Tag Management** | **API-only for MVP** | Admins edit/delete tags via `PUT /api/tags/:id` and `DELETE /api/tags/:id`. Admin Tag Management UI is in **Stretch Features**. |
| **Auth & Logout** | **JWT in `httpOnly` cookie + `Session` table** | Per-device revocation, dummy-hash timing defense, fresh DB `role` lookup and scheduled cleanup of expired/revoked sessions. |
| **Optimistic Locking** | **`Post.version` integer field** | Incremented on every update and soft delete; stale `PUT` updates return `409 Conflict` (`POST_VERSION_CONFLICT`). |
| **Soft Delete & Metadata** | **Keep `PostTag` + deletion metadata** | Stores `deletedAt`, `deletedByUserId`, `deletionType` (`"author"` \| `"moderation"`) and `deletionReason`. Preserves `PostTag` links. |
| **Admin Moderation** | **Delete published posts and drafts** | Admins cannot read private drafts by default; MVP deletion uses exact post ID from a trusted report. Admins cannot edit another author's content. |
| **Publishing Tags** | **0–5 valid existing tags** | Allowed for both drafts and published posts. |
| **Pagination** | **Page-based for MVP** | `page`, `limit`, `total`, `totalPages` (default `10`, max `50`), sorted `publishedAt DESC, id DESC`. **Cursor-based pagination** is in **Stretch Features**. |

---

## 2. Website Pages & UI Types

| Page | Route | Access | UI Type | Key Elements & Notes |
|---|---|---|---|---|
| **Home** | `/` | Public | **Public Feed / Card Grid Page** | Navigation bar, responsive blog cards, titles, short descriptions, tag chips, author name (`"Deleted Author"` if anonymized), date, Read More button and **page-based pagination**. Cover image slot is *Stretch / placeholder*. |
| **Post Detail** | `/posts/:id` | Public (drafts: owner only) | **Article Reader Page** | Blog image slot (*Stretch / placeholder*), title, author, publication date, tags, sanitized Markdown content (code blocks escaped), owner Edit/Delete actions, admin Delete action and comments section (*Stretch / placeholder*). Friendly `404` state for missing/private drafts. |
| **Editor** | `/editor`, `/editor/:id` | Logged-in (owner only) | **Split-View Markdown Authoring Page** | Ownership check on load. Title input, Markdown toolbar, writing area, live sanitized preview, tag selector (0–5 tags + inline create tag), **Save Draft**, **Publish** (disabled on click, 2-step flow saving `draftId` immediately) and **Unpublish** (with confirmation dialog). Recovers cleanly from `INVALID_TAG_IDS`, `POST_VERSION_CONFLICT` and CSRF/auth errors. |
| **My Posts** | `/my-posts` | Logged-in | **Personal Dashboard / Management List Page** | Page-based paginated list of the user's own non-deleted posts (drafts and published), status badges, quick View, Edit, Publish/Unpublish (with confirmation) and Soft-Delete actions. |
| **Login / Register** | `/login`, `/register` | Public | **Centered Auth Form Page** | Centered card form with Name (register only), Email, Password fields, inline validation, generic login error (`"Invalid email or password"`), duplicate email (`409` `EMAIL_ALREADY_EXISTS`) feedback and link between Login and Register. |

---

## 3. Wireframes
Existing wireframe images:
- **Home (Public Feed / Card Grid):** [wireframes/home.png](wireframes/home.png)
  ![Home Wireframe](wireframes/home.png)
  - Navigation bar, blog cards, cover image slot (*Stretch / placeholder*), titles, short descriptions, tags, Read More buttons and page-based pagination controls.
- **Post Detail (Article Reader):** [wireframes/post-detail.png](wireframes/post-detail.png)
  ![Post Detail Wireframe](wireframes/post-detail.png)
  - Blog image slot (*Stretch / placeholder*), title, author, date, tags, sanitized Markdown content and comments section (*Stretch / placeholder*).
- **Editor (Split-View Markdown Authoring):** [wireframes/editor.png](wireframes/editor.png)
  ![Editor Wireframe](wireframes/editor.png)
  - Title input, Markdown formatting toolbar, writing area, live sanitized preview, tag selector (0–5 tags), Save Draft, Publish and Unpublish buttons.
- **My Posts (Personal Dashboard / Management List):** *No PNG wireframe yet — defined in the UI Types table above.*
- **Login / Register (Centered Auth Form):** *No PNG wireframe yet — defined in the UI Types table above.*

---

## 4. ER Diagram
The BlogCraft database contains **five entities**: `User`, `Session`, `Post`, `Tag` and the `PostTag` join table.

> Earlier visual diagram reference: [erd/blogcraft-erd.png](erd/blogcraft-erd.png). The Mermaid diagram below reflects the finalized Week 2 schema.

```mermaid
erDiagram
    USER ||--o{ POST : authors
    USER ||--o{ POST : deletes
    USER ||--o{ SESSION : owns
    POST ||--o{ POST_TAG : has
    TAG ||--o{ POST_TAG : assigned_to

    USER {
        int id PK
        string name
        string email UK
        string passwordHash
        string role "user | admin (default user)"
        datetime createdAt
        datetime updatedAt
    }

    SESSION {
        string id PK
        int userId FK
        string tokenId UK
        datetime expiresAt
        datetime revokedAt
        datetime createdAt
    }

    POST {
        int id PK
        int userId FK "nullable ON DELETE SET NULL"
        string title
        text content "raw Markdown"
        string status "draft | published (default draft)"
        int version "default 1 (optimistic locking)"
        datetime publishedAt
        datetime deletedAt
        int deletedByUserId FK "nullable ON DELETE SET NULL"
        string deletionType "nullable: author | moderation"
        string deletionReason "nullable"
        datetime createdAt
        datetime updatedAt
    }

    TAG {
        int id PK
        string name "display name e.g. JavaScript"
        string normalizedName UK "NFKC + trim + collapse + lower"
        datetime createdAt
        datetime updatedAt
    }

    POST_TAG {
        int postId PK, FK
        int tagId PK, FK "indexed via @@index([tagId])"
    }
```

**Relationships & Database Consistency Rules:**
- **Two named Prisma relations** between `User` and `Post`: `"PostAuthor"` (`Post.userId`, nullable `ON DELETE SET NULL` -> `"Deleted Author"`) and `"PostDeletedBy"` (`Post.deletedByUserId`, nullable `ON DELETE SET NULL`). `Post.deletionType` (`"author"` \| `"moderation"`) persists even if the deleting admin account is removed.
- One `User` can have many `Sessions` (One-to-Many) for JWT revocation; expired/revoked sessions are periodically cleaned up without touching active sessions.
- One `Post` can have 0–5 `Tags` via `PostTag` (`@@id([postId, tagId])` + **`@@index([tagId])`** for fast tag counts and deletes).
- `User.email` (`UNIQUE`, trimmed + lowercase) and `Tag.normalizedName` (`UNIQUE`, NFKC + trim + collapse spaces + strip invisible chars + lowercase).
- **SQLite integrity:** Verify `PRAGMA foreign_keys;` returns `1` and test `ON DELETE CASCADE`, `ON DELETE SET NULL` and orphan prevention.
- **`status` ↔ `publishedAt` invariant:** `status = "draft"` ⇔ `publishedAt IS NULL` (enforced in backend logic, tests, and optional SQLite `CHECK` constraint).
- `Post.version` starts at `1` and increments on every update and soft delete. `PostTag` rows are **kept** on soft delete; cascading tag deletes also clean links on soft-deleted posts.

---

## 5. API Plan

### System & Security API
| Method | Endpoint | Purpose | Access | Status Codes |
|---|---|---|---|---|
| GET | `/api/health` | Check API status *(done)* | Public | `200` |
| GET | `/api/csrf-token` | Issue CSRF token (rotated on login/logout) | Public | `200` |

### Authentication API
| Method | Endpoint | Purpose | Access | Status Codes |
|---|---|---|---|---|
| POST | `/api/auth/register` | Register (forces `role: "user"`, normalized email, concurrent `409`) | Public | `201`, `400`, `409`, `429` |
| POST | `/api/auth/login` | Login (dummy-hash timing defense, `httpOnly` cookie + `Session`, rotates CSRF) | Public | `200`, `400`, `401`, `429` |
| POST | `/api/auth/logout` | Revoke current `Session`, clear cookie, rotate CSRF | Logged-in | `204`, `401` |
| GET | `/api/auth/me` | Current user with fresh DB `role` (`Cache-Control: no-store`) | Logged-in | `200`, `401` |

### Posts API
| Method | Endpoint | Purpose | Access | Status Codes |
|---|---|---|---|---|
| GET | `/api/posts` | Page-based published feed (`publishedAt DESC, id DESC`) | Public | `200`, `400` |
| GET | `/api/posts/:id` | Published post, or own draft (optional auth; expired cookie -> anon; `Cache-Control: private, no-store` for drafts/auth) | Public / Post owner | `200`, `400`, `404` |
| POST | `/api/posts` | Create draft (`status: "draft"`, `version: 1`, raw Markdown, `tagIds` 0–5, transaction) | Logged-in | `201`, `400`, `401`, `429` |
| PUT | `/api/posts/:id` | Full update/publish/unpublish (requires `version`; atomic conditional update; transaction) | Post owner | `200`, `400`, `401`, `404`, `409` |
| DELETE | `/api/posts/:id` | Atomic soft delete (records `deletedByUserId`, `deletionType`, optional `deletionReason`; increments `version`; keeps `PostTag`) | Post owner or Admin | `204`, `400`, `401`, `404` |
| GET | `/api/my-posts` | Page-based personal posts & drafts (`Cache-Control: no-store`) | Logged-in | `200`, `400`, `401` |

### Tags API
| Method | Endpoint | Purpose | Access | Status Codes |
|---|---|---|---|---|
| GET | `/api/tags` | View tags with published, non-deleted `postCount` | Public | `200` |
| POST | `/api/tags` | Create tag (NFKC + trim + collapse + lower uniqueness) | Logged-in | `201`, `400`, `401`, `409`, `429` |
| PUT | `/api/tags/:id` | Rename tag (excludes current `id` for casing-only rename) | Admin *(API-only in MVP)* | `200`, `400`, `401`, `403`, `404`, `409` |
| DELETE | `/api/tags/:id` | Delete tag (cascades `PostTag`, keeps posts) | Admin *(API-only in MVP)* | `204`, `400`, `401`, `403`, `404` |

### Standard Response Formats
- **Page-Based Pagination (`GET /api/posts`, `GET /api/my-posts`):**
  `{ "data": [], "pagination": { "page": 1, "limit": 10, "total": 24, "totalPages": 3 } }` (`default limit: 10`, `max: 50`).
- **Unified Structured Error:**
  `{ "error": "INVALID_TAG_IDS", "message": "One or more selected tags no longer exist.", "invalidTagIds": [5] }`
  Codes: `VALIDATION_ERROR`, `INVALID_TAG_IDS`, `UNAUTHORIZED`, `INVALID_CREDENTIALS`, `FORBIDDEN`, `CSRF_INVALID`, `NOT_FOUND`, `EMAIL_ALREADY_EXISTS`, `TAG_ALREADY_EXISTS`, `POST_VERSION_CONFLICT`, `RATE_LIMIT_EXCEEDED`, `INTERNAL_ERROR`.

---

## 6. Access, Publishing, Security & Editor Rules
- **Draft visibility & caching:** Only owners read drafts via `GET /api/posts/:id`. Expired/revoked cookies on `GET /api/posts/:id` are treated as anonymous (draft -> `404`, published -> `200`); protected routes still return `401`. Use `Cache-Control: private, no-store` on drafts/authenticated post details and `Cache-Control: no-store` on `/api/my-posts` and `/api/auth/me`. Admins cannot read private drafts by default (MVP deletes by exact reported ID).
- **Author-only editing & optimistic locking:** `PUT /api/posts/:id` requires `version` and uses an atomic conditional update (`id`, `userId`, `deletedAt IS NULL`, `version`) inside a transaction; stale version -> `409` (`POST_VERSION_CONFLICT`), non-owner/deleted -> `404`. `userId` comes strictly from the session; no mass assignment of protected fields. `/editor/:id` checks ownership on load.
- **Admin permissions:** Admins can soft-delete both published posts and drafts (with `deletionType: "moderation"` and optional `deletionReason`) and rename/delete tags **API-only**. Admins cannot edit another author's content. First admin is seeded offline.
- **Publishing & unpublishing:** New posts start as `"draft"` (`version: 1`). Validate against target status (unpublishing to `"draft"` allows empty content + confirmation modal). `publishedAt` stays unchanged on typo edits to an already-published post, resets to `null` on unpublish, and refreshes on republish. Invalid statuses return `400`.
- **Soft deletion:** Atomic `WHERE id = ? AND deletedAt IS NULL AND (userId = ? OR isAdmin)` sets `deletedAt`, `deletedByUserId`, `deletionType`, `deletionReason`, increments `version`, and keeps `PostTag` rows. Repeated/concurrent deletes return `404` without overwriting `deletedAt`.
- **Tag normalization & M:N safety:** NFKC Unicode normalization, strip/reject zero-width chars, trim, collapse internal spaces (`"Web  Dev"` == `"Web Dev"`), reject empty/punctuation-only names, lowercase `normalizedName` (`UNIQUE` -> `409`). `PUT /api/tags/:id` excludes current `id` so casing-only renames succeed. Post endpoints accept `tagIds` only (0–5 unique existing IDs; else `400` `INVALID_TAG_IDS`) in a DB transaction.
- **Authentication security:** Precomputed dummy password hash on login for nonexistent emails; identical `"Invalid email or password"` error; fresh DB `User.role` lookup on every protected request; scheduled `Session` cleanup; `EMAIL_ALREADY_EXISTS` (`409`) on concurrent duplicate signup; `httpOnly`, `secure` (prod), `sameSite: "strict"` cookies.
- **Markdown & XSS security:** Store **raw Markdown** text (never HTML-sanitize raw input so code blocks like `<script>alert("hi")</script>` and `if (a < b && c > d)` stay intact). Parse Markdown -> HTML, then allowlist-sanitize generated HTML (backend sanitizer when producing HTML; `marked` + **DOMPurify** on frontend). Block `javascript:`/`data:` URLs, strip unsafe `<svg>`/`onload`, restrict embedded HTML and enable **CSP** blocking inline scripts.
- **Rate limiting, CSRF & hardening:** `app.set("trust proxy", 1)` (exact hop count, not blind `true`). Key login/register limits by IP; key `POST /api/posts` and `POST /api/tags` by `req.user.id`. CORS allowlist + `credentials: true`; CSRF token + `Origin` validation rotated on login/logout (`403 CSRF_INVALID` prompts refresh + auth check); `helmet`; `100kb` JSON limit; safe centralized error handler.
- **Editor error handling & draft preservation:** Disable **Publish** immediately on click and save `draftId` right after Step 1 (`POST`) so retries never duplicate drafts. On `INVALID_TAG_IDS`, preserve title/content, refresh tags, highlight/remove deleted tag and allow retry. On `POST_VERSION_CONFLICT` or `CSRF_INVALID`/`401`, warn without silently discarding unsaved work.

---

## 7. MVP Features (Must Have)
- User registration, login (dummy-hash timing defense), logout (`Session` revocation + CSRF rotation) and `GET /api/auth/me` (fresh DB `role`).
- Role-based access (`user` and `admin`), offline admin seed script and scheduled `Session` cleanup.
- Draft creation (`version: 1`, 2-step Publish protection) and editing with **Markdown toolbar + live sanitized preview**, optimistic locking (`409`), and draft-preserving `INVALID_TAG_IDS` recovery.
- Publish and unpublish own posts (confirmation dialog, target-status validation, `publishedAt` preserved on typo edits).
- Soft-delete posts (owner & admin moderation via exact ID; `deletedByUserId`, `deletionType`, `deletionReason`; keeps `PostTag`).
- View **page-based paginated** published posts (**Home**, `publishedAt DESC, id DESC`), **Post Detail** (no draft caching) and personal posts/drafts (**My Posts**).
- Normalized tags (`NFKC` + internal-space collapse + casing-safe rename), `PostTag.tagId` index, published-only post counts; admin rename/delete **API-only for MVP**.
- Security layer: Zod, `httpOnly` cookie + CSRF rotation + CORS allowlist, raw-Markdown + parsed-HTML sanitization (DOMPurify + CSP), proxy-aware rate limiting, `helmet` and unified structured error responses.

## 8. Stretch Features (Future Enhancements)
- **Cursor-based pagination** using `(publishedAt, id)` for the public feed.
- **Advanced restoration functionality** (authors restore author-deleted posts as `"draft"`; moderation-deleted posts require admin approval).
- **Admin Moderation Dashboard & Tag Management UI** (reviewing reported drafts/posts and frontend UI for `PUT`/`DELETE /api/tags/:id`).
- Search blog posts.
- Filter published posts by tag (`?tag=`).
- Add comments on published posts.
- Add likes and bookmarks.
- Upload cover images for posts.
- User profile management and self-service account deletion (anonymizing `Post.userId` while preserving `deletionType`).
