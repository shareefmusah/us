import React, { useState, useRef, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  Image,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import { useConnection } from "../context/ConnectionContext";

export default function ChatScreen() {
  const { messages, sendMessage, username, partnerStatus, connected } = useConnection();
  const [draft, setDraft] = useState("");
  const listRef = useRef(null);

  useEffect(() => {
    // Auto-scroll to the latest message when a new one arrives
    if (messages.length > 0) {
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 100);
    }
  }, [messages.length]);

  const handleSendText = () => {
    if (!draft.trim()) return;
    sendMessage({ type: "text", text: draft.trim() });
    setDraft("");
  };

  const handleSendPhoto = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) return;

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.5, // keep payload size reasonable since it travels as base64
      base64: true,
    });

    if (!result.canceled && result.assets?.[0]?.base64) {
      const asset = result.assets[0];
      sendMessage({
        type: "photo",
        imageBase64: `data:image/jpeg;base64,${asset.base64}`,
      });
    }
  };

  const renderMessage = ({ item }) => {
    const isMe = item.sender === username;
    return (
      <View style={[styles.bubbleRow, isMe ? styles.rowMe : styles.rowThem]}>
        <View style={[styles.bubble, isMe ? styles.bubbleMe : styles.bubbleThem]}>
          {item.type === "photo" ? (
            <Image source={{ uri: item.imageBase64 }} style={styles.photo} resizeMode="cover" />
          ) : (
            <Text style={[styles.bubbleText, isMe && styles.bubbleTextMe]}>{item.text}</Text>
          )}
        </View>
      </View>
    );
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={90}
    >
      <View style={styles.statusBar}>
        <View style={[styles.dot, { backgroundColor: connected ? "#4caf50" : "#ccc" }]} />
        <Text style={styles.statusText}>
          {connected ? `Connected · she's ${partnerStatus}` : "Connecting..."}
        </Text>
      </View>

      <FlatList
        ref={listRef}
        data={messages}
        keyExtractor={(item) => item.id || `${item.timestamp}-${Math.random()}`}
        renderItem={renderMessage}
        contentContainerStyle={styles.list}
      />

      <View style={styles.inputRow}>
        <TouchableOpacity style={styles.photoButton} onPress={handleSendPhoto}>
          <Text style={styles.photoButtonText}>📷</Text>
        </TouchableOpacity>
        <TextInput
          style={styles.input}
          placeholder="Type something sweet..."
          value={draft}
          onChangeText={setDraft}
          multiline
        />
        <TouchableOpacity style={styles.sendButton} onPress={handleSendText}>
          <Text style={styles.sendButtonText}>Send</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff5f7" },
  statusBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: "#ffe9ef",
  },
  dot: { width: 8, height: 8, borderRadius: 4, marginRight: 6 },
  statusText: { fontSize: 12, color: "#a05070" },
  list: { padding: 12, paddingBottom: 20 },
  bubbleRow: { marginVertical: 4, flexDirection: "row" },
  rowMe: { justifyContent: "flex-end" },
  rowThem: { justifyContent: "flex-start" },
  bubble: { maxWidth: "75%", borderRadius: 18, padding: 12 },
  bubbleMe: { backgroundColor: "#d1477a" },
  bubbleThem: { backgroundColor: "#fff", borderWidth: 1, borderColor: "#f0d5dd" },
  bubbleText: { fontSize: 16, color: "#333" },
  bubbleTextMe: { color: "#fff" },
  photo: { width: 200, height: 200, borderRadius: 12 },
  inputRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    padding: 10,
    backgroundColor: "#fff",
    borderTopWidth: 1,
    borderTopColor: "#f0d5dd",
  },
  photoButton: { padding: 8, marginRight: 4 },
  photoButtonText: { fontSize: 22 },
  input: {
    flex: 1,
    backgroundColor: "#f7f0f2",
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 15,
    maxHeight: 100,
  },
  sendButton: { marginLeft: 8, paddingHorizontal: 14, paddingVertical: 10 },
  sendButtonText: { color: "#d1477a", fontWeight: "700", fontSize: 15 },
});
