import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from "react-native";
import { useConnection } from "../context/ConnectionContext";
import { register, login } from "../api";

export default function AuthScreen() {
  const { loginSuccess } = useConnection();
  const [mode, setMode] = useState("login"); // "login" | "register"
  const [username, setUsername] = useState("");
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);

  const canSubmit = username.trim().length >= 2 && pin.trim().length >= 4;

  const handleSubmit = async () => {
    if (!canSubmit || busy) return;
    setBusy(true);
    try {
      const cleanUsername = username.trim();
      const cleanPin = pin.trim();

      if (mode === "register") {
        await register(cleanUsername, cleanPin);
      }
      await login(cleanUsername, cleanPin);
      await loginSuccess(cleanUsername.toLowerCase());
    } catch (e) {
      Alert.alert("Oops", e.message || "Something went wrong.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <Text style={styles.title}>Us 💌</Text>
      <Text style={styles.subtitle}>
        {mode === "login" ? "Welcome back" : "Pick a username just the two of you will use"}
      </Text>

      <Text style={styles.label}>Username</Text>
      <TextInput
        style={styles.input}
        placeholder="e.g. sam"
        value={username}
        onChangeText={setUsername}
        autoCapitalize="none"
        autoCorrect={false}
      />

      <Text style={styles.label}>PIN</Text>
      <TextInput
        style={styles.input}
        placeholder="4+ digits"
        value={pin}
        onChangeText={setPin}
        secureTextEntry
        keyboardType="number-pad"
      />

      <TouchableOpacity
        style={[styles.button, (!canSubmit || busy) && styles.buttonDisabled]}
        disabled={!canSubmit || busy}
        onPress={handleSubmit}
      >
        <Text style={styles.buttonText}>
          {busy ? "Please wait..." : mode === "login" ? "Log in" : "Create account"}
        </Text>
      </TouchableOpacity>

      <TouchableOpacity onPress={() => setMode(mode === "login" ? "register" : "login")}>
        <Text style={styles.switchText}>
          {mode === "login" ? "New here? Create a username" : "Already have a username? Log in"}
        </Text>
      </TouchableOpacity>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: "center", padding: 24, backgroundColor: "#fff5f7" },
  title: { fontSize: 34, fontWeight: "700", textAlign: "center", color: "#d1477a" },
  subtitle: { fontSize: 15, textAlign: "center", color: "#888", marginBottom: 32 },
  label: { fontSize: 13, fontWeight: "600", color: "#555", marginBottom: 6, marginTop: 14 },
  input: {
    backgroundColor: "#fff",
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    borderWidth: 1,
    borderColor: "#f0d5dd",
  },
  button: {
    backgroundColor: "#d1477a",
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: "center",
    marginTop: 28,
  },
  buttonDisabled: { backgroundColor: "#e6b9cb" },
  buttonText: { color: "#fff", fontSize: 17, fontWeight: "700" },
  switchText: { textAlign: "center", marginTop: 18, color: "#d1477a", fontSize: 13, fontWeight: "600" },
});
