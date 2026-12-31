import { BrowserRouter, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import Layout from "./components/Layout";
import ProtectedRoute from "./components/ProtectedRoute";
import HomePage from "./pages/HomePage";
import PostDetailPage from "./pages/PostDetailPage";
import EditorPage from "./pages/EditorPage";
import MyPostsPage from "./pages/MyPostsPage";
import AuthPage from "./pages/AuthPage";

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Layout>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/posts/:id" element={<PostDetailPage />} />
            <Route path="/auth" element={<AuthPage />} />

            <Route
              path="/editor"
              element={
                <ProtectedRoute>
                  <EditorPage key="new" />
                </ProtectedRoute>
              }
            />

            <Route
              path="/editor/:id"
              element={
                <ProtectedRoute>
                  <EditorPage key="edit" />
                </ProtectedRoute>
              }
            />

            <Route
              path="/my-posts"
              element={
                <ProtectedRoute>
                  <MyPostsPage />
                </ProtectedRoute>
              }
            />
          </Routes>
        </Layout>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;