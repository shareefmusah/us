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
import { pairWithPartner } from "../api";

export default function PairScreen() {
  const { username, confirmPairing, logout } = useConnection();
  const [partnerUsername, setPartnerUsername] = useState("");
  const [busy, setBusy] = useState(false);

  const canSubmit = partnerUsername.trim().length >= 2;

  const handlePair = async () => {
    if (!canSubmit || busy) return;
    setBusy(true);
    try {
      await pairWithPartner(username, partnerUsername.trim());
      confirmPairing(partnerUsername.trim().toLowerCase());
    } catch (e) {
      Alert.alert("Oops", e.message || "Could not pair. Double check the username.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <Text style={styles.title}>Almost there 💫</Text>
      <Text style={styles.subtitle}>
        You're logged in as <Text style={styles.bold}>{username}</Text>. Enter her username to link
        your accounts — you'll only need to do this once.
      </Text>

      <TextInput
        style={styles.input}
        placeholder="her username"
        value={partnerUsername}
        onChangeText={setPartnerUsername}
        autoCapitalize="none"
        autoCorrect={false}
      />

      <TouchableOpacity
        style={[styles.button, (!canSubmit || busy) && styles.buttonDisabled]}
        disabled={!canSubmit || busy}
        onPress={handlePair}
      >
        <Text style={styles.buttonText}>{busy ? "Linking..." : "Link accounts"}</Text>
      </TouchableOpacity>

      <Text style={styles.hint}>
        If she hasn't created her username yet, have her open the app and register first.
      </Text>

      <TouchableOpacity onPress={logout} style={{ marginTop: 24 }}>
        <Text style={styles.logoutText}>Not you? Log out</Text>
      </TouchableOpacity>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: "center", padding: 24, backgroundColor: "#fff5f7" },
  title: { fontSize: 28, fontWeight: "700", textAlign: "center", color: "#d1477a" },
  subtitle: { fontSize: 14, textAlign: "center", color: "#888", marginBottom: 28, lineHeight: 20 },
  bold: { fontWeight: "700", color: "#555" },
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
    marginTop: 20,
  },
  buttonDisabled: { backgroundColor: "#e6b9cb" },
  buttonText: { color: "#fff", fontSize: 17, fontWeight: "700" },
  hint: { fontSize: 12, color: "#999", textAlign: "center", marginTop: 18, lineHeight: 18 },
  logoutText: { textAlign: "center", color: "#a05070", fontSize: 12, textDecorationLine: "underline" },
});
