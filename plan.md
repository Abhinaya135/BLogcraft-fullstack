# BlogCraft – Project Development Plan

## 1. Project Overview
BlogCraft is a full-stack blogging platform focused on **Technology, Education and Lifestyle**. Registered authors can create, edit, save drafts, publish, unpublish and soft-delete blog posts, while students and general readers can browse and read published articles organized with tags.

This plan builds on the completed Week 1 setup (React + Vite frontend, Express backend with `GET /api/health`) and follows the project rules in `.agent/rules.md` (RESTful naming, Zod validation, no committed secrets, separate frontend/backend code, clean readable code).

---

## 2. Website Pages
- **Home:** Displays a paginated list of published, non-deleted blog posts with navigation bar, blog cards, titles, descriptions and Read More buttons.
- **Post Detail:** Displays the complete sanitized content of a selected post, including blog image placeholder/slot, title, author name (or `"Deleted Author"`), date, tags and future comments section.
- **Editor:** Allows logged-in authors to write, edit, preview, save as draft, publish and unpublish posts (title input, formatting toolbar, writing area, preview, tag selector for up to 5 tags, Save Draft and Publish buttons).
- **My Posts:** Displays a paginated list of the logged-in user's own non-deleted posts, including both drafts and published articles.
- **Login/Register:** Allows visitors to create a new account or log in.

---

## 3. Wireframe Summary
- **Home:** Navigation bar, blog cards, images, titles, short excerpts, tags and Read More buttons.
- **Post Detail:** Blog image, title, author name, publication date, tags, sanitized article content and comments section (stretch feature).
- **Editor:** Title input, formatting toolbar, writing area, live preview, tag picker (0–5 tags), Save Draft and Publish/Unpublish buttons.

---

## 4. Database Design (ER Diagram & Entities)

The database contains five entities: **User**, **Session**, **Post**, **Tag** and the **PostTag** join table.

```mermaid
erDiagram
    USER ||--o{ POST : creates
    USER ||--o{ SESSION : owns
    POST ||--o{ POST_TAG : has
    TAG ||--o{ POST_TAG : assigned_to

    USER {
        int id PK
        string name
        string email UK
        string passwordHash
        enum role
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
        int userId FK
        string title
        text content
        enum status
        datetime publishedAt
        datetime deletedAt
        datetime createdAt
        datetime updatedAt
    }

    TAG {
        int id PK
        string name
        string normalizedName UK
        datetime createdAt
        datetime updatedAt
    }

    POST_TAG {
        int postId PK
        int tagId PK
    }
```

### Entity Details & Constraints

#### 1. `User`
- `id` *(PK)*: Unique user identifier.
- `name` *(required)*: Display name shown to readers.
- `email` *(required, `UNIQUE`)*: Normalized (trimmed and lowercased) before saving and querying to prevent duplicate accounts.
- `passwordHash` *(required)*: Securely hashed password (`bcrypt` or `argon2id`). Never returned in API responses.
- `role` *(required, enum: `"user"` | `"admin"`, default `"user"`)*: Assigned server-side during registration. Users cannot set or escalate their own role. Only an existing admin can grant admin privileges. The first admin is created via a seed script (never through an API endpoint).
- `createdAt`, `updatedAt`: Automatic timestamps.

#### 2. `Session`
- Supports JWT logout and real token revocation so a copied token cannot be reused after logout.
- `id` *(PK)*: Unique session identifier.
- `userId` *(FK -> `User.id`, `ON DELETE CASCADE`)*: Owner of the session.
- `tokenId` *(required, `UNIQUE`)*: Unique JWT ID (`jti`) or hashed token identifier stored server-side.
- `expiresAt` *(required)*: Must match the JWT expiry time.
- `revokedAt` *(nullable)*: Set when the user logs out. Any token whose session is missing, expired or revoked is rejected with `401 Unauthorized`.
- `createdAt`: Timestamp when the session was created.

#### 3. `Post`
- `id` *(PK)*: Unique post identifier.
- `userId` *(FK -> `User.id`, **nullable**, `ON DELETE SET NULL`)*: Post author. Nullable so that if a user account is deleted in the future, their posts remain published/preserved and are displayed under `"Deleted Author"`.
- `title` *(required)*: Post headline.
- `content` *(required, may be empty for drafts)*: Blog content.
- `status` *(required, enum: `"draft"` | `"published"`, default `"draft"`)*: Every new post starts as `"draft"`.
- `publishedAt` *(nullable)*: Set to the current timestamp when published, reset to `NULL` when unpublished back to `"draft"`, and updated to the new timestamp if published again.
- `deletedAt` *(nullable)*: Soft-deletion timestamp. `NULL` means active; non-null means soft-deleted.
- `createdAt`, `updatedAt`: Automatic timestamps.

#### 4. `Tag`
- `id` *(PK)*: Unique tag identifier.
- `name` *(required)*: Human-readable display name (e.g., `"JavaScript"`). Extra leading/trailing spaces are trimmed.
- `normalizedName` *(required, `UNIQUE`)*: Trimmed and lowercased version of `name` (e.g., `"javascript"`). The database `UNIQUE` constraint prevents duplicates even during simultaneous requests (`"JavaScript"`, `"javascript"` and `"  JavaScript  "` are duplicates; `"java-script"` is a different tag).
- `createdAt`, `updatedAt`: Automatic timestamps.

#### 5. `PostTag` (Many-to-Many Join Table)
- Connects `Post` and `Tag` in a many-to-many relationship.
- `postId` *(PK, FK -> `Post.id`, `ON DELETE CASCADE`)*
- `tagId` *(PK, FK -> `Tag.id`, `ON DELETE CASCADE`)*
- **Composite Primary Key `(postId, tagId)`** guarantees the same tag cannot be attached to the same post twice.
- **Keep on soft delete:** When a post is soft-deleted (`deletedAt` is set), its `PostTag` rows are **kept** so that tags remain intact if the post is ever restored. Public queries and tag post counts simply filter out rows where `Post.deletedAt IS NOT NULL`.
- Deleting a `Tag` (admin-only) cascades only to its `PostTag` links and does not delete posts.
- Unused tags are not deleted automatically when a post is soft-deleted or updated.

### Key Relationships
- One **User** can create many **Posts** (One-to-Many; `Post.userId` becomes `NULL` if the user is deleted).
- One **User** can have many **Sessions** (One-to-Many, enabling per-device logout and revocation).
- One **Post** can have 0–5 **Tags**, and one **Tag** can belong to many **Posts** (Many-to-Many via `PostTag`).

---

## 5. API Design

All routes follow REST naming conventions. Responses never expose `passwordHash`, session tokens, stack traces, raw database errors or other authors' email addresses.

| Method | Endpoint | Purpose | Access | Rules & Key Status Codes |
|---|---|---|---|---|
| GET | `/api/health` | Check API status | Public | Returns `{ ok: true }`. *(Already implemented)* — `200` |
| GET | `/api/csrf-token` | Issue CSRF token for cookie-auth requests | Public | Used by the frontend on state-changing requests (`POST`, `PUT`, `DELETE`). — `200` |
| POST | `/api/auth/register` | Register a new user | Public | Trims/lowercases email, always assigns `role: "user"`, hashes password, creates `Session` and sets `httpOnly` cookie. — `201`, `400` (validation), `409` (duplicate email), `429` (rate limit) |
| POST | `/api/auth/login` | Log in a user | Public | Always returns `"Invalid email or password"` whether email is missing or password is wrong. Creates `Session` and sets `httpOnly` cookie. — `200`, `400`, `401`, `429` |
| POST | `/api/auth/logout` | Log out current session | Logged-in | Marks the current `Session` as revoked (`revokedAt`) and clears the auth cookie. — `204`, `401` |
| GET | `/api/auth/me` | Get current logged-in user | Logged-in | Returns `{ id, name, email, role }` for the authenticated user (no `passwordHash`). Useful after login or page refresh. — `200`, `401` |
| GET | `/api/posts` | List published posts | Public | Returns only `status = "published"` and `deletedAt IS NULL` (ignores any `?status=draft`). Paginated (`page`, `limit`). Includes tags and author `name` (or `"Deleted Author"`), never author email. — `200`, `400` (invalid query params) |
| GET | `/api/posts/:id` | View a single post | Public / Post owner | Uses optional auth. Active published post -> anyone. Active draft -> owner only. Draft requested by others/logged-out users, soft-deleted post or missing post -> `404`. Invalid `:id` -> `400`. — `200`, `400`, `404` |
| POST | `/api/posts` | Create a new draft post | Logged-in | Takes `userId` strictly from auth session, forces `status: "draft"` and `publishedAt: null`. Accepts `tagIds` (0–5 unique existing IDs). Saves post and `PostTag` rows in a transaction. — `201`, `400`, `401`, `429` |
| PUT | `/api/posts/:id` | Full update, publish or unpublish | Post owner | Requires all fields (`title`, `content`, `status`, `tagIds`). Ignores/rejects `id`, `userId`, `role`, `createdAt`, `updatedAt`, `publishedAt`, `deletedAt`. Updates `publishedAt` server-side. Saves post and `PostTag` rows in a transaction. Others/soft-deleted/missing -> `404`. — `200`, `400`, `401`, `404` |
| DELETE | `/api/posts/:id` | Soft-delete a post | Post owner or Admin | Sets `deletedAt` timestamp and keeps `PostTag` rows. Allowed for both published posts and drafts when called by owner or admin. Missing, already deleted or unauthorized -> `404`. — `204`, `400`, `401`, `404` |
| GET | `/api/my-posts` | List user's own posts and drafts | Logged-in | Returns active (`deletedAt IS NULL`) posts where `userId = req.user.id`, both drafts and published. Paginated (`page`, `limit`). — `200`, `400`, `401` |
| GET | `/api/tags` | List all tags with post counts | Public | `postCount` counts **only** posts where `status = "published"` and `deletedAt IS NULL`. — `200` |
| POST | `/api/tags` | Create a new tag | Logged-in | Trims name, computes `normalizedName` (lowercase), relies on DB `UNIQUE` constraint to stop race conditions. — `201`, `400`, `401`, `409` (duplicate), `429` |
| PUT | `/api/tags/:id` | Rename an existing tag | Admin | Updates `name` and `normalizedName`, checks uniqueness. — `200`, `400`, `401`, `403`, `404`, `409` |
| DELETE | `/api/tags/:id` | Delete a tag | Admin | Deletes tag and its `PostTag` relationships (posts remain intact). — `204`, `400`, `401`, `403`, `404` |

### Common HTTP Status Codes
- `200 OK`: Successful read or update.
- `201 Created`: Resource created (`register`, `POST /api/posts`, `POST /api/tags`).
- `204 No Content`: Successful delete or logout with no response body.
- `400 Bad Request`: Zod validation failure, invalid `:id`, missing required `PUT` fields, invalid `status`, duplicate/unknown/too many `tagIds`, or invalid pagination params.
- `401 Unauthorized`: Missing, invalid, expired or revoked authentication session.
- `403 Forbidden`: Logged in, but lacks required role (e.g., regular user calling admin-only tag edit/delete) or CSRF check failed.
- `404 Not Found`: Resource does not exist, is soft-deleted, or is hidden by ownership rules (drafts and unauthorized edit/delete requests).
- `409 Conflict`: Duplicate email on registration or duplicate tag name on create/rename.
- `429 Too Many Requests`: Rate limit exceeded.

---

## 6. Access Control & Domain Rules

### Draft Visibility
- Only the post owner can view their own drafts via `GET /api/posts/:id` (enabled by optional auth middleware that reads the cookie if present, without blocking anonymous readers from published posts).
- Logged-out visitors and other logged-in users receive `404 Not Found` for any draft ID so the API never leaks whether a draft exists.
- `GET /api/posts` always enforces `status = "published"` and `deletedAt IS NULL`, ignoring query params like `?status=draft`.
- Authors manage their own drafts and published articles through `GET /api/my-posts`.

### Author-Only Editing (No Mass Assignment)
- Only the post owner can edit a post via `PUT /api/posts/:id`. If another user attempts to edit a post (draft or published), the server returns `404 Not Found`.
- The backend takes `userId` exclusively from the authenticated session, never from the request body.
- Request bodies must never be allowed to set `id`, `userId`, `role`, `createdAt`, `updatedAt`, `publishedAt` or `deletedAt`.
- Because `PUT` is a full replacement, the client must send all required fields (`title`, `content`, `status`, `tagIds`). Missing required fields return `400 Bad Request`.
- Soft-deleted posts cannot be edited (`404 Not Found`).

### Admin Permissions
- Admins can delete **both published posts and drafts** via `DELETE /api/posts/:id` for moderation.
- Admins can rename (`PUT /api/tags/:id`) and delete (`DELETE /api/tags/:id`) shared tags.
- Admins **cannot** edit another author's post content via `PUT /api/posts/:id` (editing remains strictly owner-only).
- Regular logged-in users can create and use tags, but cannot rename or delete them (`403 Forbidden`).
- Only existing admins can promote another user to `"admin"`; the first admin is seeded offline.

### Publishing & Unpublishing Rules
- Every post created with `POST /api/posts` starts with `status: "draft"` and `publishedAt: null` (even if the client submits `"published"`).
- Only the post owner can publish or unpublish their post by updating `status` through `PUT /api/posts/:id`.
- On the **Editor** page, clicking **Publish** on a brand-new post uses a two-step flow: `POST /api/posts` (create draft) -> `PUT /api/posts/:id` (publish). The frontend stores the new post ID right after step 1 so retrying after a validation error does not create duplicate drafts.
- **Unpublishing** (`published` -> `draft`) is allowed for the post owner.
- **`publishedAt` lifecycle:**
  - Set to current timestamp when transitioning `draft` -> `published`.
  - Reset to `NULL` when transitioning `published` -> `draft`.
  - Updated to the new timestamp when published again.
- **Status validation:**
  - Only `"draft"` and `"published"` are valid. Values like `"deleted"` or `"featured"` return `400 Bad Request`.
  - **Drafts:** Allow minimal or empty `content` and `0–5` tags.
  - **Publishing:** Requires a valid non-empty `title`, valid non-empty `content`, and `0–5` valid existing tag IDs.

### Soft Deletion Rules
- `DELETE /api/posts/:id` sets `deletedAt` to the current timestamp instead of permanently removing the row.
- `PostTag` relationships are **kept** when a post is soft-deleted so tags are preserved if a post is later restored.
- Unused tags are not auto-deleted.
- All list, detail, edit and tag-count queries filter `deletedAt IS NULL`.
- Deleting a `User` account in the future sets `Post.userId` to `NULL` (`ON DELETE SET NULL`) so articles remain readable under `"Deleted Author"`.

### Tag & Many-to-Many Rules
- `POST /api/posts` and `PUT /api/posts/:id` accept `tagIds` (numeric IDs), not tag names.
- Duplicate tag IDs (e.g., `[3, 3, 7]`) return `400 Bad Request`.
- Unknown/nonexistent tag IDs return `400 Bad Request` and never auto-create tags.
- Maximum **5 tags** per post (0–5 allowed for both drafts and published posts).
- Saving a post and replacing its `PostTag` links must run inside a single **database transaction** so any failure rolls back cleanly.
- Tag creation/renaming trims whitespace and stores lowercase `normalizedName` with a DB `UNIQUE` constraint; duplicates return `409 Conflict` even under concurrent requests.
- `GET /api/tags` returns `postCount` counting **only** published, non-deleted posts (`status = "published" AND deletedAt IS NULL`).
- Load posts, authors and tags using batched/joined queries to avoid N+1 database queries.

---

## 7. Security Rules

### Authentication, Cookies, CORS & CSRF
- **Passwords:** Hash with `bcrypt` or `argon2id` using a safe cost factor. Enforce sensible password rules in Zod.
- **Login & Registration errors:** Return `"Invalid email or password"` on login for both missing emails and wrong passwords. Return `409 Conflict` on duplicate emails during registration.
- **JWT + Session cookies:** Store the JWT in a cookie configured with:
  - `httpOnly: true` (not readable by JavaScript)
  - `secure: true` in production (HTTPS only)
  - `sameSite: "strict"` where compatible
  - Explicit expiration matching `Session.expiresAt`
- **Logout & revocation:** `POST /api/auth/logout` sets `Session.revokedAt` in the database and clears the cookie so the old token cannot be reused.
- **CORS:** Replace open `app.use(cors())` with an explicit allowlist containing only the configured frontend origin (`CLIENT_ORIGIN`) and `credentials: true`.
- **CSRF protection:** Require a CSRF token on state-changing requests (`POST`, `PUT`, `DELETE`) and validate the request `Origin` header against the allowlist.
- **Secrets:** Keep `DATABASE_URL`, `JWT_SECRET`, `CLIENT_ORIGIN` and `NODE_ENV` in environment variables; list placeholders in `.env.example` and never commit real secrets.

### Zod Validation, XSS Protection & Rate Limiting
- **Zod validation:** Validate all request bodies, route parameters (`:id`) and query parameters (`page`, `limit`) before running database queries.
- **XSS protection (defense in depth):**
  - Sanitize blog HTML on the backend before saving or returning it so non-browser clients are also safe.
  - Sanitize rendered HTML on the frontend with **DOMPurify** before displaying it on **Post Detail** or **Editor Preview**. Never render untrusted HTML directly.
- **Rate limiting:** Apply rate limits to `POST /api/auth/login`, `POST /api/auth/register`, `POST /api/posts` and `POST /api/tags` to deter brute-force attacks and spam (return `429 Too Many Requests`).
- **Express hardening:** Add security headers (`helmet`), enforce request body size limits (e.g., `express.json({ limit: "100kb" })`) and use a centralized error handler that returns safe messages without exposing stack traces or database errors.

### Pagination & API Response Security
- **Pagination:** `GET /api/posts` and `GET /api/my-posts` accept `page` (default `1`) and `limit` (default `10`, max `50`), returning paginated `data` plus metadata (`page`, `limit`, `total`, `totalPages`).
- **Response hygiene:** Explicitly select safe fields in every query. Never return `passwordHash`, `Session` tokens or other authors' email addresses.
- **Public author info:** Public post responses expose only the author's display `name` (or `"Deleted Author"` when `userId` is `NULL`).

---

## 8. MVP Features (Must Have)
- User registration, login, logout (with `Session` revocation) and `GET /api/auth/me`.
- Role-based permissions (`user` and `admin`) with an offline admin seed script.
- Create blog posts as drafts.
- Edit own blog posts (full `PUT` update with transaction-safe tags).
- Publish and unpublish own posts with `publishedAt` tracking.
- Soft-delete posts (owner and admin moderation) while preserving `PostTag` rows.
- View paginated published posts on the Home page and individual posts on Post Detail.
- View paginated personal posts and drafts on the My Posts page.
- Create tags (logged-in users), view tags with accurate published post counts, and admin rename/delete tags with duplicate prevention.
- Core security layer: Zod validation, `httpOnly` cookie + CSRF + CORS allowlist, DOMPurify/XSS sanitization, rate limiting, `helmet` and safe error handling.

---

## 9. Stretch Features (Future Enhancements)
- Search blog posts.
- Filter published posts by tag.
- Restore soft-deleted posts (leveraging the preserved `PostTag` links).
- Add comments on published posts.
- Add likes and bookmarks.
- Upload cover images.
- User profile management and self-service account deletion (with author anonymization).

---

## 10. Development Plan
1. **Review Week 1 foundation** — Confirm React + Vite frontend, Express backend, proxy setup and `GET /api/health` work locally.
2. **Design & create database schema** — Implement `User`, `Session`, `Post`, `Tag` and `PostTag` tables with constraints (`UNIQUE` email, `UNIQUE` `normalizedName`, composite PK on `PostTag`, nullable `Post.userId`, soft-delete/publish timestamps) plus an offline admin seed script.
3. **Add API security & validation baseline** — Replace open `cors()` with origin allowlist + `credentials`, add `helmet`, JSON size limit, cookie parser, CSRF protection, rate limiting, Zod validation helpers and a centralized safe error handler.
4. **Build authentication & sessions** — Implement `/api/auth/register`, `/api/auth/login`, `/api/auth/logout` and `/api/auth/me` with password hashing, `Session` table tracking and `httpOnly` cookies.
5. **Build tags API** — Implement `GET /api/tags` (counting only published, non-deleted posts), `POST /api/tags` (lowercase normalization + `409 Conflict`), and admin-only `PUT`/`DELETE /api/tags/:id`.
6. **Build posts API** — Implement `GET /api/posts`, `GET /api/posts/:id` (optional auth), `GET /api/my-posts`, `POST /api/posts`, `PUT /api/posts/:id` (publish/unpublish + `publishedAt` + draft vs publish Zod rules) and `DELETE /api/posts/:id` (soft delete keeping `PostTag` links), using DB transactions and pagination.
7. **Build React pages & auth state** — Implement Login/Register, Home (paginated published feed), Post Detail (with DOMPurify), My Posts (drafts + published) and Editor (with 2-step publish flow, live sanitized preview and tag selector for 0–5 tags).
8. **Test & verify** — Test all happy paths and security edge cases (draft isolation, `404` on unauthorized access, duplicate tags race/casing, logout token reuse, invalid status/tag IDs, XSS payloads, rate limits and pagination).
9. **Sync documentation** — Keep `docs/week2-planning.md` and `.env.example` aligned with this plan.
10. **Deploy** — Configure production environment variables (`secure: true` cookies, `CLIENT_ORIGIN`, `DATABASE_URL`, `JWT_SECRET`) and deploy frontend and backend.

---

## 11. Expected Outcome
A secure, beginner-friendly full-stack blogging platform where authors can safely register, manage drafts, publish and unpublish articles organized with normalized tags, admins can moderate content and manage tags, and readers can browse published posts with pagination and strong API/XSS protection.
