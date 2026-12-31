import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { apiRequest } from "../api/client";
import TagSelector from "../components/TagSelector";

function EditorPage() {
  const { id } = useParams();
  const isEditing = Boolean(id);
  const navigate = useNavigate();

  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [content, setContent] = useState("");
  const [selectedTagIds, setSelectedTagIds] = useState([]);
  const [tags, setTags] = useState([]);
  const [loadedId, setLoadedId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const loading = isEditing && loadedId !== id;

  useEffect(() => {
    apiRequest("/api/tags")
      .then((data) => setTags(data.tags))
      .catch(() => setTags([]));
  }, []);

  useEffect(() => {
    if (!isEditing) return;

    let active = true;

    apiRequest(`/api/posts/${id}`)
      .then((data) => {
        if (!active) return;
        setTitle(data.post.title);
        setSummary(data.post.summary || "");
        setContent(data.post.content);
        setSelectedTagIds((data.post.tags || []).map((t) => t.id));
        setError("");
        setLoadedId(id);
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message);
        setLoadedId(id);
      });

    return () => {
      active = false;
    };
  }, [id, isEditing]);

  async function savePost(status) {
    setSaving(true);
    setError("");
    setFieldErrors({});

    const payload = {
      title,
      content,
      status,
      tagIds: selectedTagIds,
      ...(summary.trim() ? { summary } : {}),
    };

    try {
      const data = isEditing
        ? await apiRequest(`/api/posts/${id}`, { method: "PUT", body: payload })
        : await apiRequest("/api/posts", { method: "POST", body: payload });

      navigate(status === "published" ? `/posts/${data.post.id}` : "/my-posts");
    } catch (err) {
      setError(err.message);
      if (err.details) {
        const mapped = {};
        for (const item of err.details) {
          if (item.field) mapped[item.field] = item.message;
        }
        setFieldErrors(mapped);
      }
    } finally {
      setSaving(false);
    }
  }

  function handleTagCreated(newTag) {
    setTags((prev) =>
      [...prev, newTag].sort((a, b) => a.name.localeCompare(b.name))
    );
  }

  if (loading) {
    return <p className="muted status-message">Loading editor...</p>;
  }

  return (
    <section className="page editor-page">
      <div className="page-header">
        <div>
          <h1>{isEditing ? "Edit Post" : "Write a New Post"}</h1>
          <p className="muted">Save as a draft anytime or publish when ready.</p>
        </div>
        <Link to="/my-posts" className="btn btn-secondary">
          My Posts
        </Link>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <form
        className="form-card"
        onSubmit={(e) => {
          e.preventDefault();
          savePost("draft");
        }}
      >
        <div className="form-group">
          <label htmlFor="post-title">Title</label>
          <input
            id="post-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Give your article a clear title"
            maxLength={160}
            required
          />
          {fieldErrors.title && <p className="field-error">{fieldErrors.title}</p>}
        </div>

        <div className="form-group">
          <label htmlFor="post-summary">
            Summary <span className="muted">(optional)</span>
          </label>
          <input
            id="post-summary"
            type="text"
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Short excerpt shown on the home feed (auto-generated if left blank)"
            maxLength={300}
          />
          {fieldErrors.summary && <p className="field-error">{fieldErrors.summary}</p>}
        </div>

        <div className="form-group">
          <label htmlFor="post-content">Content</label>
          <textarea
            id="post-content"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Write your blog post..."
            rows={12}
            required
          />
          {fieldErrors.content && <p className="field-error">{fieldErrors.content}</p>}
        </div>

        <div className="form-group">
          <label>Tags</label>
          <TagSelector
            tags={tags}
            selectedIds={selectedTagIds}
            onChange={setSelectedTagIds}
            onTagCreated={handleTagCreated}
          />
        </div>

        <div className="form-actions">
          <button
            type="submit"
            className="btn btn-secondary"
            disabled={saving}
          >
            {saving ? "Saving..." : "Save as Draft"}
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={saving}
            onClick={() => savePost("published")}
          >
            {saving ? "Publishing..." : "Publish Post"}
          </button>
        </div>
      </form>
    </section>
  );
}

export default EditorPage;
