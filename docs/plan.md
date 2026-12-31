# BlogCraft – Project Development Plan

## 1. Project Overview
BlogCraft is a full-stack blogging platform focused on **Technology, Education and Lifestyle**. Registered authors can create, edit, save drafts, publish, unpublish and soft-delete blog posts, while students and general readers can browse and read published articles organized with tags.

This plan builds on the completed Week 1 setup (React + Vite frontend, Express backend with `GET /api/health`) and follows the project rules in `.agent/rules.md` (RESTful naming, Zod validation, no committed secrets, separate frontend/backend code, clean readable code).

---

## 2. Confirmed Technical Decisions
| Area | Decision | Notes |
|---|---|---|
| **Database & ORM** | **SQLite + Prisma** | Zero-setup local DB (`*.db` already ignored in `.gitignore`). Supports foreign keys (`PRAGMA foreign_keys = ON`), `UNIQUE` constraints, composite PK on `PostTag`, `ON DELETE SET NULL` and transactions. Because SQLite lacks native SQL enums, `User.role`, `Post.status` and `Post.deletionType` are stored as `String` columns and strictly validated in Zod and backend logic. |
| **Editor Format** | **Markdown toolbar with live preview** | Stores **raw Markdown** text (never HTML-sanitized on raw input). Parsed to HTML via `marked` + **DOMPurify** on the frontend and allowlist-sanitized on the backend whenever HTML is generated. |
| **Admin Tag Management** | **API-only for MVP** | Admins manage shared tags via `PUT /api/tags/:id` and `DELETE /api/tags/:id` (REST API). A dedicated Admin Tag Management UI is deferred to **Stretch Features**. |
| **Auth & Logout** | **JWT in `httpOnly` cookie + `Session` table** | Supports per-device logout, token revocation, dummy-hash timing defense, fresh DB `role` lookup and scheduled cleanup of expired/revoked sessions. |
| **Optimistic Locking** | **`Post.version` integer field** | Incremented on every update and soft delete; stale `PUT` updates return `409 Conflict` (`POST_VERSION_CONFLICT`). |
| **Soft Delete & Moderation Metadata** | **Keep `PostTag` + track deletion metadata** | Stores `deletedAt`, `deletedByUserId`, `deletionType` (`"author"` \| `"moderation"`) and `deletionReason`. Preserves `PostTag` rows; queries filter `deletedAt IS NULL`. |
| **Admin Moderation** | **Delete published posts and drafts** | Admins cannot read private drafts by default; for MVP they can delete a draft only by exact post ID from a trusted report. Admins cannot edit another author's content. |
| **Publishing Tags** | **0–5 valid existing tags** | Allowed for both drafts and published posts. |
| **Pagination** | **Page-based for MVP** | Uses `page`, `limit`, `total`, `totalPages` (default `10`, max `50`) with deterministic `publishedAt DESC, id DESC` sorting. **Cursor-based pagination** is in **Stretch Features**. |

---

## 3. Website Pages & UI Types

| Page | Route | Access | UI Type | Key Elements & Notes |
|---|---|---|---|---|
| **Home** | `/` | Public | **Public Feed / Card Grid Page** | Navigation bar, responsive blog card grid, titles, short excerpts, tag chips, author name (`"Deleted Author"` if anonymized), date, Read More button, **page-based pagination controls** (`Previous` / `Next`). Cover image area is a *Stretch / placeholder*. |
| **Post Detail** | `/posts/:id` | Public (drafts: owner only) | **Article Reader Page** | Blog image slot (*Stretch / placeholder*), title, author name, publication date, tags, sanitized Markdown content (code blocks escaped), owner Edit/Delete actions, admin Delete action, comments section (*Stretch / placeholder*). Friendly `404` view for missing/private drafts. |
| **Editor** | `/editor`, `/editor/:id` | Logged-in (owner only) | **Split-View Markdown Authoring Page** | Verifies post ownership on load (blocks non-owners). Title input, Markdown formatting toolbar, writing area, live sanitized preview, tag picker (0–5 tags + inline create tag), **Save Draft**, **Publish** (disabled on click, 2-step flow storing `draftId` immediately) and **Unpublish** (with confirmation dialog). Handles `INVALID_TAG_IDS`, `POST_VERSION_CONFLICT` and auth/CSRF errors without losing drafts. |
| **My Posts** | `/my-posts` | Logged-in | **Personal Dashboard / Management List Page** | Page-based paginated list/table of the user's own non-deleted posts (drafts and published), status badges (`Draft` / `Published`), quick View, Edit, Publish/Unpublish (with confirmation) and Soft-Delete actions, empty state CTA. |
| **Login / Register** | `/login`, `/register` | Public | **Centered Auth Form Page** | Clean card layout with name (register only), email, password fields, inline validation messages, generic login error (`"Invalid email or password"`), duplicate email (`409` `EMAIL_ALREADY_EXISTS`) feedback, switch link between Login and Register. |

---

## 4. Wireframes

Existing wireframe images are stored under `docs/wireframes/`:

- **Home (Public Feed / Card Grid):** [docs/wireframes/home.png](docs/wireframes/home.png)
  ![Home Wireframe](docs/wireframes/home.png)
  - Contains navigation bar, blog cards, cover image slot (*Stretch / placeholder*), titles, short descriptions, tags, Read More buttons and page-based pagination controls.
- **Post Detail (Article Reader):** [docs/wireframes/post-detail.png](docs/wireframes/post-detail.png)
  ![Post Detail Wireframe](docs/wireframes/post-detail.png)
  - Contains blog image slot (*Stretch / placeholder*), title, author, date, tags, sanitized Markdown content and comments section (*Stretch / placeholder*).
- **Editor (Split-View Markdown Authoring):** [docs/wireframes/editor.png](docs/wireframes/editor.png)
  ![Editor Wireframe](docs/wireframes/editor.png)
  - Contains title input, Markdown formatting toolbar, writing area, live sanitized preview, tag selector (0–5 tags), Save Draft, Publish and Unpublish buttons.
- **My Posts (Personal Dashboard / Management List):** *No PNG wireframe yet — defined by UI type above.*
  - Contains navbar, `+ New Post` button, paginated rows/cards showing title, `Draft`/`Published` badge, updated/published date, Edit/Publish/Unpublish/View/Delete buttons.
- **Login / Register (Centered Auth Form):** *No PNG wireframe yet — defined by UI type above.*
  - Contains navbar, centered form card, inputs (Name on Register, Email, Password), submit button, inline error alert and link to toggle between Login and Register.

---

## 5. Database Design (ER Diagram & Entities)

The database contains five entities: **User**, **Session**, **Post**, **Tag** and the **PostTag** join table.

> Earlier visual diagram reference: [docs/erd/blogcraft-erd.png](docs/erd/blogcraft-erd.png). The Mermaid diagram below is the up-to-date Week 2 schema including `Session`, `PostTag`, `Post.version`, deletion metadata, roles, normalization, publishing and soft-delete fields.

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

### Entity Details & Constraints (SQLite + Prisma)

#### 1. `User`
- `id` *(PK)*: Auto-increment integer identifier.
- `name` *(required)*: Display name shown to readers.
- `email` *(required, `UNIQUE`)*: Normalized (trimmed and lowercased) before saving and querying to prevent duplicate accounts.
- `passwordHash` *(required)*: Securely hashed password (`bcrypt`/`bcryptjs` or `argon2id`). Never returned in API responses.
- `role` *(required, `String`, allowed: `"user"` | `"admin"`, default `"user"`)*: Validated in Zod/app logic (SQLite has no native SQL enum). Assigned server-side during registration; users cannot set or escalate their own role. First admin is created via an offline seed script (never via an API endpoint).
- `createdAt`, `updatedAt`: Automatic timestamps.

#### 2. `Session`
- Supports JWT logout and real token revocation so a copied token cannot be reused after logout.
- `id` *(PK)*: Unique session identifier.
- `userId` *(FK -> `User.id`, `ON DELETE CASCADE`)*: Owner of the session.
- `tokenId` *(required, `UNIQUE`)*: Unique JWT ID (`jti`) or hashed token identifier stored server-side.
- `expiresAt` *(required)*: Matches the JWT expiry time.
- `revokedAt` *(nullable)*: Set on logout. Missing, expired or revoked sessions return `401 Unauthorized` on protected routes.
- `createdAt`: Timestamp when the session was created.
- **Cleanup:** A scheduled job periodically deletes expired/revoked `Session` rows without deleting active sessions.

#### 3. `Post`
- `id` *(PK)*: Auto-increment integer identifier.
- `userId` *(FK -> `User.id`, **nullable**, `ON DELETE SET NULL`, named Prisma relation `"PostAuthor"`)*: Original post author. Nullable so deleting a user preserves their posts under `"Deleted Author"`.
- `title` *(required)*: Post headline.
- `content` *(required, may be empty for drafts)*: **Raw Markdown** content (never blindly HTML-sanitized on raw input).
- `status` *(required, `String`, allowed: `"draft"` | `"published"`, default `"draft"`)*: Validated in Zod/app logic. Every new post starts as `"draft"`.
- `version` *(required, `Int`, default `1`)*: Optimistic locking counter. Incremented on every successful `PUT` update and on soft delete (`DELETE`).
- `publishedAt` *(nullable)*: Set when transitioning `draft -> published`, reset to `NULL` on `published -> draft`, kept unchanged on typo edits while already `"published"`, and updated to the new timestamp if republished later.
- `deletedAt` *(nullable)*: Soft-deletion timestamp. `NULL` means active; non-null means soft-deleted.
- `deletedByUserId` *(FK -> `User.id`, **nullable**, `ON DELETE SET NULL`, named Prisma relation `"PostDeletedBy"`)*: Tracks who soft-deleted the post.
- `deletionType` *(nullable, `String`, allowed: `"author"` | `"moderation"`)*: Independent of `deletedByUserId` so if an admin account is later deleted (`deletedByUserId` becomes `NULL`), moderation locks stay intact.
- `deletionReason` *(nullable, `String`)*: Optional explanation recorded for admin moderation.
- `createdAt`, `updatedAt`: Automatic timestamps.

#### 4. `Tag`
- `id` *(PK)*: Auto-increment integer identifier.
- `name` *(required)*: Display name (e.g., `"JavaScript"`). Leading/trailing spaces trimmed and repeated internal spaces collapsed.
- `normalizedName` *(required, `UNIQUE`)*: NFKC-normalized, trimmed, collapsed-space, invisible-char-stripped, lowercased version of `name`. The DB `UNIQUE` constraint prevents duplicates even during concurrent requests.
- `createdAt`, `updatedAt`: Automatic timestamps.

#### 5. `PostTag` (Many-to-Many Join Table)
- Connects `Post` and `Tag` in a many-to-many relationship.
- `postId` *(PK, FK -> `Post.id`, `ON DELETE CASCADE`)*
- `tagId` *(PK, FK -> `Tag.id`, `ON DELETE CASCADE`)*
- **Composite Primary Key `(postId, tagId)`** prevents attaching the same tag to the same post twice.
- **Explicit index on `tagId` (`@@index([tagId])`)** keeps `GET /api/tags` post counts and `DELETE /api/tags/:id` cascades fast (since the composite PK only accelerates lookups starting with `postId`).
- **Keep on soft delete:** Soft-deleting a post keeps its `PostTag` rows so tags remain intact if restored later. Public queries and tag counts filter `Post.deletedAt IS NULL`.
- Deleting a `Tag` (admin-only API) cascades its `PostTag` rows (including links on soft-deleted posts); posts themselves are unaffected. Unused tags are not auto-deleted.

### Database Consistency & SQLite Integrity Rules
- **Two named Prisma relations** between `User` and `Post`: `"PostAuthor"` (`Post.userId`) and `"PostDeletedBy"` (`Post.deletedByUserId`).
- **SQLite foreign key enforcement:** Verify `PRAGMA foreign_keys;` returns `1` on database connections and test `ON DELETE CASCADE`, `ON DELETE SET NULL` and orphan prevention during migrations/tests.
- **`status` ↔ `publishedAt` invariant:** Enforce `status = "draft"` ⇔ `publishedAt IS NULL` and `status = "published"` ⇔ `publishedAt IS NOT NULL` in backend logic, automated tests, and (optionally) a SQLite `CHECK` constraint.
- **Atomic conditional updates:** `PUT /api/posts/:id` and `DELETE /api/posts/:id` check `deletedAt IS NULL` (and `version` on `PUT`) inside the DB query/transaction to prevent race conditions and TOCTOU bugs.

### Key Relationships
- One **User** can author many **Posts** (`Post.userId`, nullable on user delete).
- One **User** can soft-delete many **Posts** (`Post.deletedByUserId`, nullable on deleter delete; `deletionType` preserves moderation status).
- One **User** can have many **Sessions** (One-to-Many, enabling per-device logout and revocation).
- One **Post** can have 0–5 **Tags**, and one **Tag** can belong to many **Posts** (Many-to-Many via `PostTag`).

---

## 6. API Design

All routes follow REST naming conventions. Responses never expose `passwordHash`, session tokens, stack traces, raw database errors or other authors' email addresses.

### Endpoint Table

| Method | Endpoint | Purpose | Access | Rules & Key Status Codes |
|---|---|---|---|---|
| GET | `/api/health` | Check API status | Public | Returns `{ ok: true }`. *(Already implemented)* — `200` |
| GET | `/api/csrf-token` | Issue CSRF token for cookie-auth requests | Public | Used on state-changing requests (`POST`, `PUT`, `DELETE`). Rotated on login/logout. — `200` |
| POST | `/api/auth/register` | Register a new user | Public | Trims/lowercases email, forces `role: "user"`, hashes password, creates `Session`, sets `httpOnly` cookie, rotates CSRF token. Concurrent duplicate -> `409` (`EMAIL_ALREADY_EXISTS`). — `201`, `400`, `409`, `429` |
| POST | `/api/auth/login` | Log in a user | Public | Checks dummy hash if email missing (timing defense). Always returns `"Invalid email or password"` (`INVALID_CREDENTIALS`). Creates `Session`, sets `httpOnly` cookie, rotates CSRF token. — `200`, `400`, `401`, `429` |
| POST | `/api/auth/logout` | Log out current session | Logged-in | Marks current `Session` as revoked (`revokedAt`), clears auth cookie, rotates/clears CSRF token. — `204`, `401` |
| GET | `/api/auth/me` | Get current logged-in user | Logged-in | Reads fresh `User.role` from DB. Returns `{ user: { id, name, email, role } }` (no `passwordHash`). `Cache-Control: no-store`. — `200`, `401` |
| GET | `/api/posts` | List published posts | Public | Strictly `status = "published"` and `deletedAt IS NULL` (ignores `?status=draft`). Sorted by `publishedAt DESC, id DESC`. **Page-based pagination** (`page`, `limit`). Includes tags and author `name` (or `"Deleted Author"`), never email. — `200`, `400` |
| GET | `/api/posts/:id` | View a single post | Public / Post owner | Optional auth treats expired/revoked cookies as anonymous (published -> `200`, draft -> `404`). Sets `Cache-Control: private, no-store` for draft/authenticated responses. Includes `version` for owner editing. Invalid `:id` -> `400`. — `200`, `400`, `404` |
| POST | `/api/posts` | Create a new draft post | Logged-in | `userId` from session, forces `status: "draft"`, `publishedAt: null`, `version: 1`. Accepts raw Markdown + `tagIds` (0–5 unique existing IDs). Transaction-safe. Invalid tags -> `400` (`INVALID_TAG_IDS`). — `201`, `400`, `401`, `429` |
| PUT | `/api/posts/:id` | Full update, publish or unpublish | Post owner | Requires `title`, `content`, `status`, `tagIds`, **`version`**. Rejects protected fields (`id`, `userId`, `role`, `createdAt`, `updatedAt`, `publishedAt`, `deletedAt`, `deletedByUserId`, `deletionType`, `deletionReason`). Validates against target `status`. Atomic conditional update (`id`, `userId`, `deletedAt IS NULL`, `version`) inside transaction. Stale version -> `409` (`POST_VERSION_CONFLICT`). — `200`, `400`, `401`, `404`, `409` |
| DELETE | `/api/posts/:id` | Soft-delete a post | Post owner or Admin | Optional `deletionReason` (admin moderation). Atomic conditional update (`WHERE id = ? AND deletedAt IS NULL AND (userId = ? OR isAdmin)`), increments `version`, sets `deletedAt`, `deletedByUserId`, `deletionType` (`"author"` \| `"moderation"`), keeps `PostTag`. Already deleted/missing/unauthorized -> `404`. — `204`, `400`, `401`, `404` |
| GET | `/api/my-posts` | List user's own posts and drafts | Logged-in | Active (`deletedAt IS NULL`) posts where `userId = req.user.id`. **Page-based pagination** (`page`, `limit`). `Cache-Control: no-store`. — `200`, `400`, `401` |
| GET | `/api/tags` | List all tags with post counts | Public | `postCount` counts **only** posts where `status = "published"` and `deletedAt IS NULL` (accelerated by `PostTag.tagId` index). — `200` |
| POST | `/api/tags` | Create a new tag | Logged-in | Full normalization (NFKC, trim, collapse spaces, strip/reject zero-width & punctuation-only, lowercase `normalizedName`). DB `UNIQUE` constraint prevents race duplicates. — `201`, `400`, `401`, `409`, `429` |
| PUT | `/api/tags/:id` | Rename an existing tag | Admin *(API-only in MVP)* | Duplicate check excludes current `id` (`id != :id`) so casing-only renames succeed. Conflicts with another tag -> `409` (`TAG_ALREADY_EXISTS`). — `200`, `400`, `401`, `403`, `404`, `409` |
| DELETE | `/api/tags/:id` | Delete a tag | Admin *(API-only in MVP)* | Deletes tag and cascades `PostTag` links (posts remain intact). — `204`, `400`, `401`, `403`, `404` |

### Standard Response Shapes

**Page-Based Pagination (`GET /api/posts`, `GET /api/my-posts`):**
```json
{
  "data": [],
  "pagination": {
    "page": 1,
    "limit": 10,
    "total": 24,
    "totalPages": 3
  }
}
```
*(Default `limit`: `10`, maximum `limit`: `50`. Sorted deterministically by `publishedAt DESC, id DESC` on the public feed.)*

**Unified Structured Error Response:**
```json
{
  "error": "INVALID_TAG_IDS",
  "message": "One or more selected tags no longer exist.",
  "invalidTagIds": [5]
}
```
Standard error codes:
- `VALIDATION_ERROR` (`400`) — Zod validation failure (`details` array included).
- `INVALID_TAG_IDS` (`400`) — Deleted or nonexistent tag IDs (`invalidTagIds` array included).
- `UNAUTHORIZED` (`401`) — Missing, expired or revoked session.
- `INVALID_CREDENTIALS` (`401`) — Always `"Invalid email or password"`.
- `FORBIDDEN` (`403`) — Insufficient role.
- `CSRF_INVALID` (`403`) — Missing, expired or mismatched CSRF token / origin.
- `NOT_FOUND` (`404`) — Missing, soft-deleted or unauthorized resource.
- `EMAIL_ALREADY_EXISTS` (`409`) — Duplicate normalized email on registration.
- `TAG_ALREADY_EXISTS` (`409`) — Duplicate `normalizedName` on create or rename.
- `POST_VERSION_CONFLICT` (`409`) — Stale `version` on `PUT /api/posts/:id`.
- `RATE_LIMIT_EXCEEDED` (`429`) — Too many requests.
- `INTERNAL_ERROR` (`500`) — Safe generic message (no stack trace or DB error).

### Common HTTP Status Codes
- `200 OK`, `201 Created`, `204 No Content`
- `400 Bad Request`, `401 Unauthorized`, `403 Forbidden`, `404 Not Found`, `409 Conflict`, `429 Too Many Requests`, `500 Internal Server Error`

---

## 7. Access Control, Domain Rules & Editor UX

### Draft Visibility & Caching
- Only the post owner can view their own drafts via `GET /api/posts/:id`.
- **Optional auth behavior:** If a request to `GET /api/posts/:id` carries an expired or revoked cookie, treat it as **anonymous** — drafts return `404 Not Found`, while published posts still return `200 OK`. Protected endpoints (`GET /api/my-posts`, `GET /api/auth/me`, mutations) still return `401 Unauthorized`.
- **Admin blind spot (MVP):** Admins cannot read private drafts by default; they can delete a draft only by exact post ID from a trusted report/moderation process. An Admin Moderation Dashboard is a **Stretch feature**.
- **Caching restrictions:**
  - `Cache-Control: private, no-store` on draft and authenticated `GET /api/posts/:id` responses.
  - `Cache-Control: no-store` on `GET /api/my-posts` and `GET /api/auth/me`.
- `GET /api/posts` always enforces `status = "published"` and `deletedAt IS NULL`, ignoring `?status=draft`.

### Author-Only Editing & Optimistic Locking
- Only the post owner can edit a post via `PUT /api/posts/:id`; others receive `404 Not Found` (both drafts and published posts).
- **Optimistic locking:** Every post includes `version` (starts at `1`). `PUT /api/posts/:id` requires the `version` the client originally loaded. If another tab or admin deletion updated the row, the conditional update matches 0 rows — returning `409 Conflict` (`POST_VERSION_CONFLICT`) for version mismatch or `404` if missing/soft-deleted/not owned.
- **No mass assignment:** `userId` comes strictly from the session. Protected fields (`id`, `userId`, `role`, `createdAt`, `updatedAt`, `publishedAt`, `deletedAt`, `deletedByUserId`, `deletionType`, `deletionReason`) cannot be supplied by clients.
- `PUT` is a full replacement — missing required fields return `400 Bad Request`.
- Soft-deleted posts cannot be edited (`404 Not Found`).
- **Frontend `/editor/:id` guard:** Verifies ownership before loading the form; non-owners opening a published post are shown an access-denied message or redirected to Post Detail (backend still enforces security).

### Admin Permissions
- Admins can soft-delete **both published posts and drafts** via `DELETE /api/posts/:id` for moderation (recording `deletedByUserId`, `deletionType: "moderation"` and optional `deletionReason`).
- Admins can rename (`PUT /api/tags/:id`) and delete (`DELETE /api/tags/:id`) shared tags **via API only in MVP**.
- Admins **cannot** edit another author's post content via `PUT /api/posts/:id`.
- Regular logged-in users can create and use tags, but cannot rename or delete them (`403 Forbidden`).
- Only existing admins can grant admin privileges; first admin is seeded offline.

### Publishing & Unpublishing Rules
- Every new post created with `POST /api/posts` starts with `status: "draft"`, `publishedAt: null`, `version: 1`.
- Only the post owner can publish or unpublish via `PUT /api/posts/:id`.
- **Target-status validation:**
  - `status: "draft"` allows empty `content` (including when unpublishing a published post) and `0–5` valid tags.
  - `status: "published"` requires valid non-empty `title`, valid non-empty `content`, and `0–5` valid existing tag IDs.
  - Any other status (e.g., `"deleted"`, `"featured"`) returns `400 Bad Request`.
- **`publishedAt` lifecycle:**
  - `draft -> published`: set to current timestamp.
  - `published -> draft`: reset to `NULL`.
  - `published -> published` (typo/content edit): **`publishedAt` remains unchanged**; only `updatedAt` updates.
  - Republishing a previously unpublished post: updated to the new publication timestamp.
- **Unpublish confirmation:** Frontend displays a confirmation dialog explaining the post will become private before unpublishing.
- **Two-step Publish flow (new post):** Editor disables the **Publish** button immediately on click, calls `POST /api/posts` (creates draft), immediately saves the returned `draftId` into state and URL (`/editor/:id`), and then calls `PUT /api/posts/:id` to publish. Retries after network drops or validation errors update the same draft rather than creating duplicates.

### Soft Deletion Rules
- `DELETE /api/posts/:id` uses an atomic conditional update (`WHERE id = ? AND deletedAt IS NULL AND (userId = ? OR isAdmin)`):
  - Sets `deletedAt`, `deletedByUserId`, `deletionType` (`"author"` or `"moderation"`), optional `deletionReason`.
  - Increments `version` (invalidating stale open Editor tabs).
  - First request returns `204 No Content`; duplicate/concurrent delete returns `404 Not Found` without overwriting the original `deletedAt`.
- `PostTag` rows are **kept** when a post is soft-deleted. Unused tags are not auto-deleted.
- All list, detail, edit and tag-count queries filter `deletedAt IS NULL`.
- Future user deletion sets `Post.userId = NULL` (`"Deleted Author"`) and `Post.deletedByUserId = NULL`, while `Post.deletionType` remains intact so moderation-deleted posts stay locked.
- **Future restoration rules (Stretch):** Author-deleted posts may be restored by their original author; moderation-deleted posts require admin approval. All restored posts return as `"draft"` (never auto-published).

### Duplicate Tag Prevention & Many-to-Many Rules
- **Tag normalization pipeline** (shared on create & rename):
  1. Normalize Unicode with **NFKC**.
  2. Remove or reject invisible characters (e.g., zero-width spaces).
  3. Trim leading and trailing whitespace.
  4. Collapse repeated internal spaces into one space (`"Web  Dev"` == `"Web Dev"`).
  5. Reject empty and punctuation-only tag names (e.g., `"---"`, `"!!!"`).
  6. Lowercase into `normalizedName` protected by a DB `UNIQUE` constraint (`"JavaScript"`, `"javascript"` and `"  JavaScript  "` -> duplicates; `"java-script"` is distinct).
- **Casing-only rename:** On `PUT /api/tags/:id`, the duplicate check excludes the current tag ID (`id != :id`) so renaming `"javascript"` -> `"JavaScript"` succeeds while conflicting with another tag returns `409 Conflict` (`TAG_ALREADY_EXISTS`).
- **Post-tag linkage:** `POST`/`PUT` posts accept `tagIds` (0–5 unique positive integer IDs, never tag names). Duplicate or nonexistent IDs return `400` (`INVALID_TAG_IDS` with `invalidTagIds` list). Never auto-create tags.
- Save post and `PostTag` changes inside a single **database transaction** with rollback on error.
- **Editor deleted-tag recovery:** When `INVALID_TAG_IDS` occurs during saving/publishing, the Editor preserves title and content, displays a clear error, refreshes available tags, highlights/removes deleted tags and allows retrying without losing work.
- `GET /api/tags` counts **only** published, non-deleted posts (`status = "published" AND deletedAt IS NULL`). Use batched/joined queries to avoid N+1 queries.

---

## 8. Security Rules

### Authentication, Cookies, CORS & CSRF
- **Password hashing:** `bcrypt`/`bcryptjs` or `argon2id` with safe cost factor and Zod password rules.
- **Timing-attack mitigation:** During `POST /api/auth/login`, if the email does not exist, verify the submitted password against a **precomputed dummy hash** (same algorithm and cost) before returning `"Invalid email or password"`.
- **Fresh DB role lookup:** `requireAuth` never trusts `role` embedded in the JWT; it verifies JWT signature/expiry, checks the `Session` row (not revoked/expired), and reads the user's current `role` from the database.
- **Session cleanup:** Scheduled task removes expired/revoked `Session` rows without affecting active sessions.
- **Duplicate registration race:** Catch DB unique-constraint errors on concurrent signups and return `409 Conflict` (`EMAIL_ALREADY_EXISTS`) instead of `500`.
- **Cookies:** `httpOnly: true`, `secure: true` in production, `sameSite: "strict"` where compatible, expiry matching `Session.expiresAt`.
- **CORS:** Explicit allowlist (`CLIENT_ORIGIN`) with `credentials: true` (replace open `app.use(cors())`).
- **CSRF protection & rotation:** Double-submit/synchronizer CSRF token + `Origin` validation on state-changing requests (`POST`, `PUT`, `DELETE`). Rotate/invalidate CSRF tokens on login and logout. On two-tab stale CSRF (`403 CSRF_INVALID`), the frontend refreshes `/api/csrf-token` and checks `/api/auth/me` before prompting/retrying without silently discarding draft edits.
- **Secrets:** Keep `DATABASE_URL`, `JWT_SECRET`, `CLIENT_ORIGIN`, `NODE_ENV` and `SEED_ADMIN_*` in env variables; placeholders only in `.env.example`.

### Markdown & XSS Protection
- **Store raw Markdown:** Validate with Zod and enforce size limits. Do **not** blindly run an HTML sanitizer on raw Markdown input, so code blocks (e.g., `<script>alert("hi")</script>`) and comparisons (`if (a < b && c > d)`) remain intact and properly escaped as code.
- **Sanitize generated HTML:**
  - Backend: Whenever generating HTML output, parse Markdown -> HTML and sanitize with an allowlist HTML sanitizer.
  - Frontend: Parse Markdown with `marked` and sanitize the generated HTML with **DOMPurify** before rendering on **Post Detail** and **Editor Preview**.
- **Strict allowlist:** Block dangerous URL schemes (`javascript:`, `data:`), strip unsafe `<svg>` elements and event handlers (`onload`, `onerror`), and restrict embedded HTML.
- **Content Security Policy (CSP):** Configure CSP via `helmet` blocking inline scripts by default (avoid `unsafe-inline` and `unsafe-eval` unless strictly necessary).

### Rate Limiting, Proxy Config & Hardening
- **Proxy handling:** Configure Express `app.set("trust proxy", 1)` using the exact reverse-proxy hop count (avoid blind `true` which allows `X-Forwarded-For` spoofing).
- **Rate limit keys:**
  - Auth routes (`POST /api/auth/login`, `POST /api/auth/register`): keyed by **IP** (optionally IP + normalized email).
  - Content creation (`POST /api/posts`, `POST /api/tags`): keyed by authenticated **`req.user.id`**.
  - Return `429 Too Many Requests` (`RATE_LIMIT_EXCEEDED`).
- **Hardening:** `helmet`, `express.json({ limit: "100kb" })`, Zod validation on all bodies/params/queries before DB queries, centralized safe error handler (no stack traces or raw DB errors).
- **Response hygiene:** Explicitly select safe fields; never expose `passwordHash`, session tokens or other authors' emails.

---

## 9. MVP Features (Must Have)
- User registration, login (dummy-hash timing defense), logout (`Session` revocation + CSRF rotation) and `GET /api/auth/me` (fresh DB `role`).
- Role-based access (`user` and `admin`) with offline admin seed script and scheduled `Session` cleanup.
- Create blog posts as drafts (`status: "draft"`, `version: 1`, 2-step Publish protection).
- Edit own blog posts using a **Markdown toolbar with live sanitized preview**, optimistic locking (`Post.version`, `409 Conflict`), and non-destructive `INVALID_TAG_IDS` recovery.
- Publish and unpublish own posts (confirmation dialog, target-status validation, `publishedAt` preserved on typo edits).
- Soft-delete posts (owner & admin moderation via exact ID; records `deletedByUserId`, `deletionType`, `deletionReason`; keeps `PostTag` rows).
- View **page-based paginated** published posts on **Home** (`publishedAt DESC, id DESC`) and individual posts on **Post Detail** (no draft caching).
- View **page-based paginated** personal posts and drafts on **My Posts**.
- Create/view tags with NFKC normalization, casing-safe unique check, `PostTag.tagId` index and accurate published post counts; admin rename (casing-only supported) and delete **API-only for MVP**.
- Core security layer: Zod, `httpOnly` cookie + CSRF rotation + CORS allowlist, raw-Markdown + parsed-HTML sanitization (DOMPurify + backend sanitizer + CSP), proxy-aware rate limiting, `helmet`, unified error contract and safe errors.

---

## 10. Stretch Features (Future Enhancements)
- **Cursor-based pagination** using `(publishedAt, id)` for the public feed (replaces offset pagination at larger scale).
- **Advanced post restoration** (authors restore author-deleted posts as `"draft"`; moderation-deleted posts require admin approval).
- **Admin Moderation Dashboard & Tag Management UI** (reviewing reported content and frontend UI for `PUT`/`DELETE /api/tags/:id`).
- Search blog posts.
- Filter published posts by tag (`?tag=`).
- Add comments on published posts.
- Add likes and bookmarks.
- Upload cover images for posts.
- User profile management and self-service account deletion (anonymizing `Post.userId` while preserving `deletionType`).

---

## 11. Development Plan
1. **Review Week 1 foundation** — Confirm React + Vite frontend, Express backend, proxy setup and `GET /api/health` work locally.
2. **Set up SQLite + Prisma schema** — Implement `User`, `Session`, `Post` (including `version`, `deletedByUserId`, `deletionType`, `deletionReason`, two named User relations), `Tag` and `PostTag` (`@@id([postId, tagId])` + `@@index([tagId])`). Verify `PRAGMA foreign_keys = 1`, add status/publishedAt invariants and create offline admin seed script.
3. **Add API security & validation baseline** — Configure `trust proxy`, `helmet` (with CSP), CORS allowlist + `credentials`, `100kb` JSON limit, cookie parser, CSRF token + rotation, proxy-aware rate limiters, Zod validators and unified structured error handler.
4. **Build authentication & sessions** — Implement `/api/auth/register` (concurrent `409`), `/api/auth/login` (dummy-hash timing defense), `/api/auth/logout` (`Session` revocation + CSRF rotation), `/api/auth/me` (fresh DB `role`) and periodic expired/revoked session cleanup.
5. **Build tags API** — Implement full NFKC/space/junk normalization, `GET /api/tags` (published non-deleted counts), `POST /api/tags`, and admin-only API endpoints `PUT` (excluding current `id`) / `DELETE /api/tags/:id`.
6. **Build posts API** — Implement `GET /api/posts` (page-based, `publishedAt DESC, id DESC`), `GET /api/posts/:id` (optional auth treating expired cookies as anonymous + `Cache-Control: private, no-store`), `GET /api/my-posts` (`Cache-Control: no-store`), `POST /api/posts`, `PUT /api/posts/:id` (optimistic locking `version`, atomic conditional update, `INVALID_TAG_IDS`) and `DELETE /api/posts/:id` (atomic soft delete recording deletion metadata & keeping `PostTag`).
7. **Build React pages & auth state** — Implement Login/Register, Home, Post Detail (`marked` + `DOMPurify`), My Posts and Editor (ownership guard, raw Markdown toolbar + live sanitized preview, 2-step Publish disabling button & storing `draftId`, Unpublish confirmation, draft-preserving `INVALID_TAG_IDS` / `409` / CSRF recovery).
8. **Test & verify** — Test happy paths and edge cases: draft isolation, expired cookie on optional auth, cache headers, optimistic locking `409`, conditional delete race, NFKC/casing-only tag rename, dummy-hash login, fresh DB role downgrade, logout replay, Markdown code-block XSS, CSP, rate limits and `PRAGMA foreign_keys`.
9. **Sync documentation & env template** — Keep `plan.md`, `docs/week2-planning.md` and `.env.example` aligned.
10. **Deploy** — Configure production environment variables (`secure: true` cookies, `CLIENT_ORIGIN`, `DATABASE_URL`, `JWT_SECRET`, `trust proxy`) and deploy frontend and backend.

---

## 12. Expected Outcome
A secure, well-architected full-stack blogging platform where authors safely write, draft, publish, unpublish and manage Markdown articles with optimistic locking and normalized tags, admins moderate content and manage tags via API, and readers enjoy paginated published posts protected against XSS, CSRF, timing attacks and race conditions.
