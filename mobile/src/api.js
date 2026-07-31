import { SERVER_URL } from "./config";

async function post(path, body) {
  const res = await fetch(`${SERVER_URL}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Something went wrong. Please try again.");
  return data;
}

export function register(username, pin) {
  return post("/api/register", { username, pin });
}

export function login(username, pin) {
  return post("/api/login", { username, pin });
}

export function pairWithPartner(username, partnerUsername) {
  return post("/api/pair", { username, partnerUsername });
}
