// This file is the only place that knows how accounts and pairings are stored.
// If SUPABASE_URL and SUPABASE_SERVICE_KEY are set (as they will be on Render),
// it uses real Supabase Postgres tables — permanent, no expiration.
// If they're NOT set, it falls back to in-memory storage so you can develop
// and test locally without setting up Supabase first. That fallback resets
// every time the server restarts, so don't rely on it for anything real.

const bcrypt = require("bcryptjs");

const hasSupabase = !!(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_KEY);

let supabase = null;
if (hasSupabase) {
  const { createClient } = require("@supabase/supabase-js");
  supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY);
} else {
  console.warn(
    "[db] SUPABASE_URL / SUPABASE_SERVICE_KEY not set — using in-memory storage.\n" +
    "     This is fine for local testing, but accounts will NOT persist across restarts.\n" +
    "     Set those env vars (see supabase_schema.sql) before deploying for real."
  );
}

// --- In-memory fallback store (dev only) ---
const memUsers = new Map(); // username -> { username, pinHash }
const memPairs = new Map(); // username -> partnerUsername (stored both directions)

function roomIdFor(a, b) {
  return [a, b].sort().join("::");
}

async function createUser(username, pin) {
  const pinHash = await bcrypt.hash(pin, 10);

  if (hasSupabase) {
    const { data: existing } = await supabase
      .from("users")
      .select("username")
      .eq("username", username)
      .maybeSingle();
    if (existing) return { error: "That username is taken." };

    const { error } = await supabase.from("users").insert({ username, pin_hash: pinHash });
    if (error) return { error: error.message };
    return { success: true };
  }

  if (memUsers.has(username)) return { error: "That username is taken." };
  memUsers.set(username, { username, pinHash });
  return { success: true };
}

async function verifyUser(username, pin) {
  if (hasSupabase) {
    const { data: user } = await supabase
      .from("users")
      .select("*")
      .eq("username", username)
      .maybeSingle();
    if (!user) return { error: "No account with that username." };

    const valid = await bcrypt.compare(pin, user.pin_hash);
    if (!valid) return { error: "Wrong PIN." };
    return { success: true };
  }

  const user = memUsers.get(username);
  if (!user) return { error: "No account with that username." };

  const valid = await bcrypt.compare(pin, user.pinHash);
  if (!valid) return { error: "Wrong PIN." };
  return { success: true };
}

async function getPartner(username) {
  if (hasSupabase) {
    const { data } = await supabase
      .from("pairs")
      .select("*")
      .or(`user_a.eq.${username},user_b.eq.${username}`)
      .maybeSingle();
    if (!data) return null;
    return data.user_a === username ? data.user_b : data.user_a;
  }

  return memPairs.get(username) || null;
}

async function createPairing(username, partnerUsername) {
  if (username === partnerUsername) return { error: "You can't pair with yourself." };

  const existingPartner = await getPartner(username);
  if (existingPartner) return { error: "already_paired", partner: existingPartner };

  if (hasSupabase) {
    const { data: partner } = await supabase
      .from("users")
      .select("username")
      .eq("username", partnerUsername)
      .maybeSingle();
    if (!partner) return { error: "No account found with that username." };

    const [user_a, user_b] = [username, partnerUsername].sort();
    const { error } = await supabase.from("pairs").insert({ user_a, user_b });
    if (error) return { error: error.message };
    return { success: true };
  }

  if (!memUsers.has(partnerUsername)) return { error: "No account found with that username." };
  memPairs.set(username, partnerUsername);
  memPairs.set(partnerUsername, username);
  return { success: true };
}

module.exports = { createUser, verifyUser, getPartner, createPairing, roomIdFor, hasSupabase };
