import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../api/client";
import PostCard from "../components/PostCard";

function MyPostsPage() {
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    let active = true;
    apiRequest("/api/posts/mine")
      .then((data) => {
        if (active) setPosts(data.posts);
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  async function handlePublish(postId) {
    setBusyId(postId);
    setError("");
    try {
      const data = await apiRequest(`/api/posts/${postId}/publish`, {
        method: "PATCH",
      });
      setPosts((prev) =>
        prev.map((post) => (post.id === postId ? data.post : post))
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(postId) {
    if (!window.confirm("Delete this post permanently?")) return;
    setBusyId(postId);
    setError("");
    try {
      await apiRequest(`/api/posts/${postId}`, { method: "DELETE" });
      setPosts((prev) => prev.filter((post) => post.id !== postId));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="page">
      <div className="page-header">
        <div>
          <h1>My Posts</h1>
          <p className="muted">Manage your drafts and published articles.</p>
        </div>
        <Link to="/editor" className="btn btn-primary">
          New Post
        </Link>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {loading ? (
        <p className="muted status-message">Loading your posts...</p>
      ) : posts.length === 0 ? (
        <div className="empty-state">
          <p>You haven't created any posts yet.</p>
          <Link to="/editor" className="btn btn-primary">
            Write your first post
          </Link>
        </div>
      ) : (
        <div className="post-list">
          {posts.map((post) => {
            const isBusy = busyId === post.id;
            return (
              <PostCard
                key={post.id}
                post={post}
                showStatus
                actions={
                  <>
                    <Link to={`/editor/${post.id}`} className="btn btn-secondary btn-sm">
                      Edit
                    </Link>
                    {post.status === "draft" && (
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        disabled={isBusy}
                        onClick={() => handlePublish(post.id)}
                      >
                        {isBusy ? "..." : "Publish"}
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      disabled={isBusy}
                      onClick={() => handleDelete(post.id)}
                    >
                      Delete
                    </button>
                  </>
                }
              />
            );
          })}
        </div>
      )}
    </section>
  );
}

export default MyPostsPage;
