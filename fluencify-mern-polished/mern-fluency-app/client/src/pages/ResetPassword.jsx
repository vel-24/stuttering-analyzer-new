import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { resetPassword } from "../api/auth.js";

export default function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get("token") || "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    if (password.length < 8) return setError("Password must be at least 8 characters");
    if (password !== confirm) return setError("The two passwords do not match");
    setLoading(true);
    try {
      setMessage(await resetPassword(token, password));
    } catch (err) {
      setError(err.response?.data?.error || "Could not reset the password. Please request a new link.");
    } finally {
      setLoading(false);
    }
  }

  if (!token) {
    return (
      <div className="container">
        <div className="card">
          <h2>Reset link missing</h2>
          <p className="muted">This page needs the link from your reset email. <Link to="/forgot-password">Request a new link</Link>.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="container">
      <div className="card">
        <h2>Choose a new password</h2>
        {error && <div className="error">{error}</div>}
        {message ? (
          <>
            <div className="success">{message}</div>
            <p><Link to="/login">Go to log in</Link></p>
          </>
        ) : (
          <form onSubmit={handleSubmit}>
            <label>New password</label>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={8} required />
            <label>Confirm new password</label>
            <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} minLength={8} required />
            <button className="primary" type="submit" disabled={loading}>
              {loading ? "Saving..." : "Update password"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
