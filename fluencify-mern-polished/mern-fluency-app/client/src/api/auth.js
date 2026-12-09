import api from "./client.js";

function store(data) {
  localStorage.setItem("token", data.token);
  localStorage.setItem("user", JSON.stringify(data.user));
  return data.user;
}

export async function signup({ name, email, password }) {
  const { data } = await api.post("/auth/signup", { name, email, password });
  return store(data);
}

export async function login({ email, password }) {
  const { data } = await api.post("/auth/login", { email, password });
  return store(data);
}

export function logout() {
  localStorage.removeItem("token");
  localStorage.removeItem("user");
}

export function currentUser() {
  try {
    const raw = localStorage.getItem("user");
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveUser(user) {
  localStorage.setItem("user", JSON.stringify(user));
  return user;
}

export async function refreshUser() {
  const { data } = await api.get("/auth/me");
  return saveUser(data.user);
}

export async function updateProfile(fields) {
  const { data } = await api.patch("/auth/me", fields);
  return saveUser(data.user);
}

export async function forgotPassword(email) {
  const { data } = await api.post("/auth/forgot-password", { email });
  return data.message;
}

export async function resetPassword(token, password) {
  const { data } = await api.post("/auth/reset-password", { token, password });
  return data.message;
}

export async function changePassword(currentPassword, newPassword) {
  const { data } = await api.post("/auth/change-password", { currentPassword, newPassword });
  return data.message;
}

export async function deleteAccount(password) {
  await api.delete("/auth/me", { data: { password } });
  logout();
}
