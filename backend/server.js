// "Us" backend.
//
// Two jobs, same as before, plus a third:
//   1. Accounts — register/login with a username + PIN
//   2. Pairing — link two accounts together permanently (no more room codes)
//   3. Relay — chat messages, photos, and live drawing strokes between paired accounts
//
// Accounts and pairings are stored via db.js (Supabase in production, in-memory for local dev).
// Chat/drawing history is still in-memory only — see the README for why that's an
// intentional next step rather than something baked in now.

const express = require("express");
const http = require("http");
const cors = require("cors");
const { Server } = require("socket.io");
const db = require("./db");

const app = express();
app.use(cors());
app.use(express.json({ limit: "10mb" })); // photos travel as base64, so allow bigger payloads

const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: "*" },
  maxHttpBufferSize: 1e7, // 10MB, for photo payloads sent over the socket
});

function normalize(username) {
  return (username || "").trim().toLowerCase();
}

app.get("/", (req, res) => {
  res.json({
    status: "ok",
    message: "Us backend is running.",
    storage: db.hasSupabase ? "supabase" : "in-memory (dev mode — not persistent)",
  });
});

// --- Auth & pairing (plain REST — simple to call from the app, simple to test with curl) ---

app.post("/api/register", async (req, res) => {
  const username = normalize(req.body?.username);
  const pin = (req.body?.pin || "").trim();

  if (username.length < 2) return res.status(400).json({ error: "Username must be at least 2 characters." });
  if (pin.length < 4) return res.status(400).json({ error: "PIN must be at least 4 characters." });

  const result = await db.createUser(username, pin);
  if (result.error) return res.status(400).json(result);
  res.json({ success: true });
});

app.post("/api/login", async (req, res) => {
  const username = normalize(req.body?.username);
  const pin = (req.body?.pin || "").trim();

  if (!username || !pin) return res.status(400).json({ error: "Username and PIN are required." });

  const result = await db.verifyUser(username, pin);
  if (result.error) return res.status(401).json(result);

  const partnerUsername = await db.getPartner(username);
  res.json({ success: true, partnerUsername });
});

app.post("/api/pair", async (req, res) => {
  const username = normalize(req.body?.username);
  const partnerUsername = normalize(req.body?.partnerUsername);

  if (!username || !partnerUsername) {
    return res.status(400).json({ error: "Both usernames are required." });
  }

  const result = await db.createPairing(username, partnerUsername);
  if (result.error) return res.status(400).json(result);
  res.json({ success: true });
});

// --- Chat history per room (in-memory, capped) ---
const roomHistory = new Map(); // roomId -> array of message objects
const MAX_HISTORY = 200;

function addToHistory(roomId, message) {
  if (!roomHistory.has(roomId)) roomHistory.set(roomId, []);
  const history = roomHistory.get(roomId);
  history.push(message);
  if (history.length > MAX_HISTORY) history.shift();
}

io.on("connection", (socket) => {
  let currentRoom = null;
  let currentUsername = null;

  // The app calls this right after connecting, using the username from login.
  // The server looks up who they're paired with and joins them to that shared
  // room automatically — this replaces the old "room code" entirely.
  socket.on("auth:join", async ({ username }) => {
    currentUsername = normalize(username);
    if (!currentUsername) return;

    const partner = await db.getPartner(currentUsername);
    if (!partner) {
      socket.emit("auth:status", { paired: false });
      return;
    }

    currentRoom = db.roomIdFor(currentUsername, partner);
    socket.join(currentRoom);
    socket.emit("auth:status", { paired: true, partnerUsername: partner });

    const history = roomHistory.get(currentRoom) || [];
    socket.emit("room:history", history);

    socket.to(currentRoom).emit("presence:update", { username: currentUsername, status: "online" });
  });

  // --- Chat messages (text or photo) ---
  socket.on("chat:message", (message) => {
    if (!currentRoom) return;
    const fullMessage = {
      ...message,
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      timestamp: Date.now(),
    };
    addToHistory(currentRoom, fullMessage);
    io.to(currentRoom).emit("chat:message", fullMessage);
  });

  // --- Live drawing events, relayed as-is ---
  socket.on("draw:start", (data) => currentRoom && socket.to(currentRoom).emit("draw:start", data));
  socket.on("draw:point", (data) => currentRoom && socket.to(currentRoom).emit("draw:point", data));
  socket.on("draw:end", (data) => currentRoom && socket.to(currentRoom).emit("draw:end", data));
  socket.on("draw:clear", () => currentRoom && socket.to(currentRoom).emit("draw:clear"));

  socket.on("disconnect", () => {
    if (currentRoom) {
      socket.to(currentRoom).emit("presence:update", { username: currentUsername, status: "offline" });
    }
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Us backend listening on port ${PORT} (storage: ${db.hasSupabase ? "supabase" : "in-memory dev mode"})`);
});
