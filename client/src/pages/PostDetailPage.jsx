import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { apiRequest } from "../api/client";
import TagBadge from "../components/TagBadge";
import { useAuth } from "../context/AuthContext";

function formatDate(iso) {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString(undefined, {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

function PostDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [post, setPost] = useState(null);
  const [loadedId, setLoadedId] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const loading = loadedId !== id;

  useEffect(() => {
    let active = true;

    apiRequest(`/api/posts/${id}`)
      .then((data) => {
        if (!active) return;
        setPost(data.post);
        setError("");
        setLoadedId(id);
      })
      .catch((err) => {
        if (!active) return;
        setPost(null);
        setError(err.message);
        setLoadedId(id);
      });

    return () => {
      active = false;
    };
  }, [id]);

  async function handlePublish() {
    setBusy(true);
    setError("");
    try {
      const data = await apiRequest(`/api/posts/${id}/publish`, {
        method: "PATCH",
      });
      setPost(data.post);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    if (!window.confirm("Delete this post permanently?")) return;
    setBusy(true);
    setError("");
    try {
      await apiRequest(`/api/posts/${id}`, { method: "DELETE" });
      navigate("/my-posts");
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  if (loading) {
    return <p className="muted status-message">Loading article...</p>;
  }

  if (error && !post) {
    return (
      <section className="page">
        <div className="alert alert-error">{error}</div>
        <Link to="/" className="btn btn-secondary">
          Back to Home
        </Link>
      </section>
    );
  }

  if (!post) return null;

  const isAuthor = user && post.author && user.id === post.author.id;

  return (
    <article className="page article-page max-w-2xl mx-auto px-4 py-8">

      <div className="article-nav">
        <Link to={isAuthor && post.status === "draft" ? "/my-posts" : "/"} className="back-link">
          ← Back
        </Link>
        {post.status === "draft" && (
          <span className="status-pill status-draft">Draft</span>
        )}
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <header className="article-header">
        <h1>{post.title}</h1>
        <div className="post-meta">
          <span>By {post.author?.name || "Unknown Author"}</span>
          <span aria-hidden="true">·</span>
          <time dateTime={post.published_at || post.updated_at}>
            {post.published_at
              ? `Published ${formatDate(post.published_at)}`
              : `Updated ${formatDate(post.updated_at)}`}
          </time>
        </div>

        {post.tags && post.tags.length > 0 && (
          <div className="tag-list article-tags">
            {post.tags.map((tag) => (
              <TagBadge
                key={tag.id}
                tag={tag}
                onClick={(t) => navigate(`/?tag=${encodeURIComponent(t.slug)}`)}
              />
            ))}
          </div>
        )}
      </header>

      <div className="article-content text-lg leading-8">
        {post.content.split(/\n{2,}/).map((paragraph, index) => (
          <p key={index}>{paragraph}</p>
        ))}
      </div>

      {isAuthor && (
        <footer className="article-actions">
          <Link to={`/editor/${post.id}`} className="btn btn-secondary">
            Edit Post
          </Link>
          {post.status === "draft" && (
            <button
              type="button"
              className="btn btn-primary"
              disabled={busy}
              onClick={handlePublish}
            >
              {busy ? "Publishing..." : "Publish"}
            </button>
          )}
          <button
            type="button"
            className="btn btn-danger"
            disabled={busy}
            onClick={handleDelete}
          >
            Delete
          </button>
        </footer>
      )}
    </article>
  );
}

export default PostDetailPage;
