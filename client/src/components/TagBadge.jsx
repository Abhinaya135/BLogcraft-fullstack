function TagBadge({ tag, active = false, onClick }) {
  if (onClick) {
    return (
      <button
        type="button"
        className={`tag-badge tag-button ${active ? "active" : ""}`}
        onClick={() => onClick(tag)}
      >
        #{tag.name}
      </button>
    );
  }

  return <span className="tag-badge">#{tag.name}</span>;
}

export default TagBadge;
