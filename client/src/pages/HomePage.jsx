import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { apiRequest } from "../api/client";
import PostCard from "../components/PostCard";
import TagBadge from "../components/TagBadge";
import { useAuth } from "../context/AuthContext";

function HomePage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTag = searchParams.get("tag") || "";

  const [posts, setPosts] = useState([]);
  const [tags, setTags] = useState([]);
  const [loadedTag, setLoadedTag] = useState(null);
  const [error, setError] = useState("");
  const loading = loadedTag !== activeTag;

  useEffect(() => {
    apiRequest("/api/tags")
      .then((data) => setTags(data.tags))
      .catch(() => setTags([]));
  }, []);

  useEffect(() => {
    let active = true;

    const query = activeTag ? `?tag=${encodeURIComponent(activeTag)}` : "";
    apiRequest(`/api/posts${query}`)
      .then((data) => {
        if (!active) return;
        setPosts(data.posts);
        setError("");
        setLoadedTag(activeTag);
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message);
        setLoadedTag(activeTag);
      });

    return () => {
      active = false;
    };
  }, [activeTag]);

  function handleSelectTag(tag) {
    if (!tag || tag.slug === activeTag) {
      setSearchParams({});
    } else {
      setSearchParams({ tag: tag.slug });
    }
  }

  return (
    <section className="page">
      <div className="page-header">
        <div>
          <h1>Published Stories</h1>
          <p className="muted">Explore articles written by the BlogCraft community.</p>
        </div>
        {user ? (
          <Link to="/editor" className="btn btn-primary">
            Write a Post
          </Link>
        ) : (
          <Link to="/auth" className="btn btn-primary">
            Start Writing
          </Link>
        )}
      </div>

      {tags.length > 0 && (
        <div className="filter-bar" aria-label="Filter posts by tag">
          <button
            type="button"
            className={`tag-badge tag-button ${!activeTag ? "active" : ""}`}
            onClick={() => handleSelectTag(null)}
          >
            All
          </button>
          {tags.map((tag) => (
            <TagBadge
              key={tag.id}
              tag={tag}
              active={activeTag === tag.slug}
              onClick={handleSelectTag}
            />
          ))}
        </div>
      )}

      {error && <div className="alert alert-error">{error}</div>}

      {loading ? (
        <p className="muted status-message">Loading posts...</p>
      ) : posts.length === 0 ? (
        <div className="empty-state">
          <p>
            {activeTag
              ? `No published posts found for #${activeTag}.`
              : "No published posts yet."}
          </p>
          {activeTag ? (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => handleSelectTag(null)}
            >
              Clear filter
            </button>
          ) : (
            <Link to={user ? "/editor" : "/auth"} className="btn btn-primary">
              {user ? "Publish the first post" : "Sign in to write"}
            </Link>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">

          {posts.map((post) => (
            <PostCard key={post.id} post={post} onTagClick={handleSelectTag} />
          ))}
        </div>
      )}
    </section>
  );
}

export default HomePage;
