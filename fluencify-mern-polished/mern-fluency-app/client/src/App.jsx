import { useEffect, useState } from "react";
import { Routes, Route, Link, Navigate, useNavigate } from "react-router-dom";
import Login from "./pages/Login.jsx";
import Signup from "./pages/Signup.jsx";
import Record from "./pages/Record.jsx";
import History from "./pages/History.jsx";
import Profile from "./pages/Profile.jsx";
import AttemptDetail from "./pages/AttemptDetail.jsx";
import Admin from "./pages/Admin.jsx";
import Practice from "./pages/Practice.jsx";
import ProtectedRoute from "./components/ProtectedRoute.jsx";
import { currentUser, logout, refreshUser } from "./api/auth.js";

export default function App() {
  const user = currentUser();
  const navigate = useNavigate();
  const [, setTick] = useState(0);
  const rerender = () => setTick((t) => t + 1);

  // Pick up profile changes (for example the admin flag) made since the last login
  useEffect(() => {
    if (localStorage.getItem("token")) {
      refreshUser().then(rerender).catch(() => {});
    }
  }, []);

  function handleLogout() {
    logout();
    navigate("/login");
  }

  return (
    <>
      <nav>
        <Link to="/">Fluency App</Link>
        <div className="spacer" />
        {user ? (
          <>
            <Link to="/record">Analyze</Link>
            <Link to="/practice">Practice</Link>
            <Link to="/history">History</Link>
            {user.isAdmin && <Link to="/admin">Trial summary</Link>}
            <Link to="/profile" className="nav-user">{user.name}</Link>
            <button onClick={handleLogout}>Log out</button>
          </>
        ) : (
          <>
            <Link to="/login">Log in</Link>
            <Link to="/signup">Sign up</Link>
          </>
        )}
      </nav>

      <Routes>
        <Route path="/" element={<Navigate to={user ? "/record" : "/login"} replace />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route
          path="/practice"
          element={
            <ProtectedRoute>
              <Practice />
            </ProtectedRoute>
          }
        />
        <Route
          path="/record"
          element={
            <ProtectedRoute>
              <Record />
            </ProtectedRoute>
          }
        />
        <Route
          path="/history"
          element={
            <ProtectedRoute>
              <History />
            </ProtectedRoute>
          }
        />
        <Route
          path="/attempts/:id"
          element={
            <ProtectedRoute>
              <AttemptDetail />
            </ProtectedRoute>
          }
        />
        <Route
          path="/profile"
          element={
            <ProtectedRoute>
              <Profile onUserChange={rerender} />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin"
          element={
            <ProtectedRoute>
              <Admin />
            </ProtectedRoute>
          }
        />
      </Routes>
    </>
  );
}
