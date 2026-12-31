import { useState } from "react";
import { apiRequest } from "../api/client";

function TagSelector({ tags, selectedIds, onChange, onTagCreated }) {
  const [newTagName, setNewTagName] = useState("");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");

  function toggleTag(id) {
    if (selectedIds.includes(id)) {
      onChange(selectedIds.filter((item) => item !== id));
    } else {
      onChange([...selectedIds, id]);
    }
  }

  async function handleCreateTag(event) {
    event.preventDefault();
    const trimmed = newTagName.trim();
    if (!trimmed) return;

    setCreating(true);
    setError("");
    try {
      const data = await apiRequest("/api/tags", {
        method: "POST",
        body: { name: trimmed },
      });
      onTagCreated(data.tag);
      onChange([...selectedIds, data.tag.id]);
      setNewTagName("");
    } catch (err) {
      setError(err.message);
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="tag-selector">
      <div className="tag-list">
        {tags.length === 0 ? (
          <span className="muted small-text">No tags yet. Create one below.</span>
        ) : (
          tags.map((tag) => {
            const active = selectedIds.includes(tag.id);
            return (
              <button
                key={tag.id}
                type="button"
                className={`tag-badge tag-button ${active ? "active" : ""}`}
                onClick={() => toggleTag(tag.id)}
              >
                {active ? "✓ " : ""}#{tag.name}
              </button>
            );
          })
        )}
      </div>

      <div className="tag-create-row">
        <input
          type="text"
          value={newTagName}
          onChange={(e) => setNewTagName(e.target.value)}
          placeholder="New tag name"
          maxLength={40}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              handleCreateTag(e);
            }
          }}
        />
        <button
          type="button"
          className="btn btn-secondary"
          disabled={creating || !newTagName.trim()}
          onClick={handleCreateTag}
        >
          {creating ? "Adding..." : "Add Tag"}
        </button>
      </div>

      {error && <p className="field-error">{error}</p>}
    </div>
  );
}

export default TagSelector;
