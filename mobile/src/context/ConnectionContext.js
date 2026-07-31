import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { io } from "socket.io-client";
import { SERVER_URL } from "../config";

// This context owns the socket connection and the "session" — which is now
// just a saved username (set after a successful login), rather than a
// server address + room code the person had to type and share manually.
//
// Flow:
//   1. On app start, check AsyncStorage for a saved username.
//   2. If found, reconnect the socket right away using it (auto-login).
//   3. The server tells us whether we're paired yet ("auth:status").
//   4. If not paired, App.js shows the Pair screen; if paired, the Main screens.

const ConnectionContext = createContext(null);

export function ConnectionProvider({ children }) {
  const [username, setUsername] = useState(null);
  const [authChecked, setAuthChecked] = useState(false); // finished checking AsyncStorage yet?
  const [connected, setConnected] = useState(false);
  const [paired, setPaired] = useState(false);
  const [partnerUsername, setPartnerUsername] = useState(null);
  const [messages, setMessages] = useState([]);
  const [partnerStatus, setPartnerStatus] = useState("offline");

  const socketRef = useRef(null);
  const drawListenersRef = useRef({}); // set by DrawScreen while it's mounted

  const connectSocket = useCallback((name) => {
    if (socketRef.current) socketRef.current.disconnect();

    const socket = io(SERVER_URL, { transports: ["websocket"], reconnection: true });
    socketRef.current = socket;

    socket.on("connect", () => {
      setConnected(true);
      socket.emit("auth:join", { username: name });
    });

    socket.on("disconnect", () => setConnected(false));

    socket.on("auth:status", ({ paired: isPaired, partnerUsername: partner }) => {
      setPaired(isPaired);
      setPartnerUsername(partner || null);
    });

    socket.on("room:history", (history) => setMessages(history));
    socket.on("chat:message", (message) => setMessages((prev) => [...prev, message]));
    socket.on("presence:update", ({ status }) => setPartnerStatus(status));

    // Forward drawing events to whichever listener DrawScreen has registered.
    socket.on("draw:start", (data) => drawListenersRef.current.onStart?.(data));
    socket.on("draw:point", (data) => drawListenersRef.current.onPoint?.(data));
    socket.on("draw:end", (data) => drawListenersRef.current.onEnd?.(data));
    socket.on("draw:clear", () => drawListenersRef.current.onClear?.());
  }, []);

  // On app start, try to restore a saved session.
  useEffect(() => {
    (async () => {
      const saved = await AsyncStorage.getItem("us-username");
      if (saved) {
        setUsername(saved);
        connectSocket(saved);
      }
      setAuthChecked(true);
    })();
    return () => socketRef.current?.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loginSuccess = useCallback(
    async (name) => {
      await AsyncStorage.setItem("us-username", name);
      setUsername(name);
      connectSocket(name);
    },
    [connectSocket]
  );

  const confirmPairing = useCallback(
    (partner) => {
      setPaired(true);
      setPartnerUsername(partner);
      // Re-join now that we're paired, so the server places us in the shared room.
      if (username) connectSocket(username);
    },
    [connectSocket, username]
  );

  const logout = useCallback(async () => {
    await AsyncStorage.removeItem("us-username");
    socketRef.current?.disconnect();
    setUsername(null);
    setPaired(false);
    setPartnerUsername(null);
    setMessages([]);
  }, []);

  const sendMessage = useCallback(
    (message) => {
      socketRef.current?.emit("chat:message", { ...message, sender: username });
    },
    [username]
  );

  const emitDrawStart = useCallback((data) => socketRef.current?.emit("draw:start", data), []);
  const emitDrawPoint = useCallback((data) => socketRef.current?.emit("draw:point", data), []);
  const emitDrawEnd = useCallback((data) => socketRef.current?.emit("draw:end", data), []);
  const emitDrawClear = useCallback(() => socketRef.current?.emit("draw:clear"), []);
  const setDrawListeners = useCallback((listeners) => {
    drawListenersRef.current = listeners || {};
  }, []);

  return (
    <ConnectionContext.Provider
      value={{
        username,
        authChecked,
        connected,
        paired,
        partnerUsername,
        messages,
        partnerStatus,
        loginSuccess,
        confirmPairing,
        logout,
        sendMessage,
        emitDrawStart,
        emitDrawPoint,
        emitDrawEnd,
        emitDrawClear,
        setDrawListeners,
      }}
    >
      {children}
    </ConnectionContext.Provider>
  );
}

export function useConnection() {
  const ctx = useContext(ConnectionContext);
  if (!ctx) throw new Error("useConnection must be used inside a ConnectionProvider");
  return ctx;
}
