import { useState } from "react";
import { Link } from "react-router-dom";
import { forgotPassword } from "../api/auth.js";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setMessage("");
    setLoading(true);
    try {
      setMessage(await forgotPassword(email));
    } catch (err) {
      setError(err.response?.data?.error || "Could not send the reset email. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="container">
      <div className="card">
        <h2>Forgot your password?</h2>
        <p className="muted">Enter your email and we will send you a link to choose a new password. The link works for 30 minutes.</p>
        {error && <div className="error">{error}</div>}
        {message && <div className="success">{message} Check your spam folder if you do not see it.</div>}
        <form onSubmit={handleSubmit}>
          <label>Email</label>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <button className="primary" type="submit" disabled={loading}>
            {loading ? "Sending..." : "Send reset link"}
          </button>
        </form>
        <p className="muted"><Link to="/login">Back to log in</Link></p>
      </div>
    </div>
  );
}
