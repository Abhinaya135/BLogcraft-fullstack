import { Link } from "react-router-dom";
import TagBadge from "./TagBadge";

function formatDate(iso) {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function PostCard({
  post,
  showStatus = false,
  actions = null,
  onTagClick,
}) {
  const displayDate = formatDate(post.published_at || post.updated_at || post.created_at);

  return (
    <article className="post-card h-full">
      <div className="post-card-header">
        <div className="post-meta">
          <span>{post.author?.name || "Unknown Author"}</span>
          {displayDate && (
            <>
              <span aria-hidden="true">·</span>
              <time dateTime={post.published_at || post.updated_at}>{displayDate}</time>
            </>
          )}
        </div>

        {showStatus && (
          <span className={`status-pill status-${post.status}`}>
            {post.status === "published" ? "Published" : "Draft"}
          </span>
        )}
      </div>

      <h2 className="post-card-title">
        <Link to={`/posts/${post.id}`}>{post.title}</Link>
      </h2>

      <p className="post-card-summary">{post.summary}</p>

      <div className="post-card-footer">
        <div className="tag-list">
          {post.tags &&
            post.tags.map((tag) => (
              <TagBadge key={tag.id} tag={tag} onClick={onTagClick} />
            ))}
        </div>

        {actions && <div className="card-actions">{actions}</div>}
      </div>
    </article>
  );
}

export default PostCard;
