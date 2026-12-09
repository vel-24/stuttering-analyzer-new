import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { changePassword, currentUser, deleteAccount, updateProfile } from "../api/auth.js";

export default function Profile({ onUserChange }) {
  const navigate = useNavigate();
  const user = currentUser();
  const [name, setName] = useState(user?.name || "");
  const [goal, setGoal] = useState(Math.min(7, user?.weeklyGoal || 3));
  const [profileMsg, setProfileMsg] = useState("");
  const [profileErr, setProfileErr] = useState("");

  const [currentPw, setCurrentPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [pwMsg, setPwMsg] = useState("");
  const [pwErr, setPwErr] = useState("");

  const [deletePw, setDeletePw] = useState("");
  const [delErr, setDelErr] = useState("");

  async function saveProfile(e) {
    e.preventDefault();
    setProfileMsg("");
    setProfileErr("");
    try {
      const updated = await updateProfile({ name, weeklyGoal: Number(goal) });
      onUserChange?.(updated);
      setProfileMsg("Profile saved");
    } catch (err) {
      setProfileErr(err.response?.data?.error || "Could not save your profile");
    }
  }

  async function savePassword(e) {
    e.preventDefault();
    setPwMsg("");
    setPwErr("");
    try {
      setPwMsg(await changePassword(currentPw, newPw));
      setCurrentPw("");
      setNewPw("");
    } catch (err) {
      setPwErr(err.response?.data?.error || "Could not change the password");
    }
  }

  async function removeAccount(e) {
    e.preventDefault();
    setDelErr("");
    if (!window.confirm("This permanently deletes your account and all your attempts. Continue?")) return;
    try {
      await deleteAccount(deletePw);
      onUserChange?.(null);
      navigate("/signup");
    } catch (err) {
      setDelErr(err.response?.data?.error || "Could not delete the account");
    }
  }

  return (
    <div className="container">
      <div className="card">
        <h2>Profile</h2>
        <p className="muted">{user?.email}</p>
        {profileErr && <div className="error">{profileErr}</div>}
        {profileMsg && <div className="success">{profileMsg}</div>}
        <form onSubmit={saveProfile}>
          <label>Name</label>
          <input type="text" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} required />
          <label>Weekly practice goal (days per week you practise)</label>
          <input type="number" min="1" max="7" value={goal} onChange={(e) => setGoal(e.target.value)} required />
          <button className="primary" type="submit">Save changes</button>
        </form>
      </div>

      <div className="card">
        <h2>Change password</h2>
        {pwErr && <div className="error">{pwErr}</div>}
        {pwMsg && <div className="success">{pwMsg}</div>}
        <form onSubmit={savePassword}>
          <label>Current password</label>
          <input type="password" value={currentPw} onChange={(e) => setCurrentPw(e.target.value)} required />
          <label>New password (at least 8 characters)</label>
          <input type="password" value={newPw} minLength={8} onChange={(e) => setNewPw(e.target.value)} required />
          <button className="primary" type="submit">Change password</button>
        </form>
      </div>

      <div className="card danger-zone">
        <h2>Delete account</h2>
        <p className="muted">This removes your account and every attempt you have saved. It cannot be undone.</p>
        {delErr && <div className="error">{delErr}</div>}
        <form onSubmit={removeAccount}>
          <label>Enter your password to confirm</label>
          <input type="password" value={deletePw} onChange={(e) => setDeletePw(e.target.value)} required />
          <button className="danger-button" type="submit">Delete my account</button>
        </form>
      </div>
    </div>
  );
}
