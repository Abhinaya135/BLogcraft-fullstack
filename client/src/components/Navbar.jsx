import { useEffect, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

function Navbar() {
  const [apiConnected, setApiConnected] = useState(false);
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    fetch("/api/health")
      .then((response) => {
        if (!response.ok) {
          throw new Error("API connection failed");
        }
        return response.json();
      })
      .then((data) => {
        setApiConnected(data.ok === true);
      })
      .catch(() => {
        setApiConnected(false);
      });
  }, []);

  async function handleLogout() {
    try {
      await logout();
      navigate("/");
    } catch (error) {
      console.error("Logout failed:", error);
    }
  }

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <div className="navbar-left">
          <Link to="/" className="brand">
            BlogCraft
          </Link>

          <nav className="nav-links" aria-label="Main navigation">
            <NavLink to="/" end className="nav-link">
              Home
            </NavLink>
            {user && (
              <>
                <NavLink to="/editor" className="nav-link">
                  Write Post
                </NavLink>
                <NavLink to="/my-posts" className="nav-link">
                  My Posts
                </NavLink>
              </>
            )}
          </nav>
        </div>

        <div className="navbar-right">
          <span
            className={`api-pill ${apiConnected ? "connected" : "disconnected"}`}
            title={apiConnected ? "Backend API reachable" : "Backend API unreachable"}
          >
            <span className="api-dot" aria-hidden="true" />
            {apiConnected ? "API Connected" : "API Disconnected"}
          </span>

          {user ? (
            <div className="user-controls">
              <span className="user-name">{user.name}</span>
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleLogout}>
                Logout
              </button>
            </div>
          ) : (
            <Link to="/auth" className="btn btn-primary btn-sm">
              Login / Register
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}

export default Navbar;
