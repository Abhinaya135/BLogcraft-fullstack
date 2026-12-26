# BlogCraft – Week 2 Planning

## 1. Website Pages
- **Home:** Displays all published blog posts.
- **Post Detail:** Shows the complete content of a selected blog post.
- **Editor:** Allows users to write, edit and publish blog posts.
- **My Posts:** Displays the user's own posts, including drafts.
- **Login/Register:** Allows users to create an account and log in.

## 2. Wireframes
- **Home:** Contains navigation bar, blog cards, titles, descriptions and Read More buttons.
- **Post Detail:** Contains blog image, title, author, date, content and comments section.
- **Editor:** Contains title input, formatting toolbar, writing area, preview, Save Draft and Publish buttons.

## 3. ER Diagram
The BlogCraft database contains three main entities: User, Post and Tag.

- **User:** Stores user details such as ID, name, email and password.
- **Post:** Stores blog details such as title, content, status and dates.
- **Tag:** Stores categories or keywords used to organize blog posts.

**Relationships:**
- One User can create many Posts (One-to-Many).
- One Post can have many Tags, and one Tag can belong to many Posts (Many-to-Many).
- Each Post has a status: Draft or Published.

## 4. API Plan

### Authentication API

| Method | Endpoint | Purpose | Access |
|---|---|---|---|
| POST | /api/auth/register | Register | Public |
| POST | /api/auth/login | Login | Public |
| POST | /api/auth/logout | Logout | Logged-in users |

### Posts API

| Method | Endpoint | Purpose | Access |
|---|---|---|---|
| GET | /api/posts | View published posts | Everyone |
| GET | /api/posts/:id | View a post | Published posts |
| POST | /api/posts | Create a post | Logged-in users |
| PUT | /api/posts/:id | Edit a post | Post owner |
| DELETE | /api/posts/:id | Delete a post | Post owner |
| GET | /api/my-posts | View personal posts and drafts | Logged-in users |

### Tags API

| Method | Endpoint | Purpose | Access |
|---|---|---|---|
| GET | /api/tags | View tags | Everyone |
| POST | /api/tags | Create a tag | Logged-in users |
| PUT | /api/tags/:id | Edit a tag | Admin |
| DELETE | /api/tags/:id | Delete a tag | Admin |

**Access Rules:**
- Only the post owner can view drafts.
- Only the post owner can edit or delete their posts.
- Duplicate tag names are not allowed.

## 5. MVP Features
- Create a blog post.
- Edit a blog post.
- Save as draft.
- Publish a post.
- View published posts.