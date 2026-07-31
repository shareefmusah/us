import React, { useState } from "react";
import { View, Text, TouchableOpacity, StyleSheet, SafeAreaView, ActivityIndicator } from "react-native";
import { StatusBar } from "expo-status-bar";
import { ConnectionProvider, useConnection } from "./src/context/ConnectionContext";
import AuthScreen from "./src/screens/AuthScreen";
import PairScreen from "./src/screens/PairScreen";
import ChatScreen from "./src/screens/ChatScreen";
import DrawScreen from "./src/screens/DrawScreen";

function MainScreens() {
  const [tab, setTab] = useState("chat"); // "chat" | "draw"
  const { partnerUsername, logout } = useConnection();

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Us</Text>
        <View style={styles.headerRight}>
          <Text style={styles.headerRoom}>with {partnerUsername}</Text>
          <TouchableOpacity onPress={logout}>
            <Text style={styles.logoutText}>Log out</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={{ flex: 1 }}>{tab === "chat" ? <ChatScreen /> : <DrawScreen />}</View>

      <View style={styles.tabBar}>
        <TouchableOpacity style={styles.tabButton} onPress={() => setTab("chat")}>
          <Text style={[styles.tabIcon, tab === "chat" && styles.tabIconActive]}>💬</Text>
          <Text style={[styles.tabLabel, tab === "chat" && styles.tabLabelActive]}>Chat</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.tabButton} onPress={() => setTab("draw")}>
          <Text style={[styles.tabIcon, tab === "draw" && styles.tabIconActive]}>✏️</Text>
          <Text style={[styles.tabLabel, tab === "draw" && styles.tabLabelActive]}>Draw</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

function Root() {
  const { authChecked, username, paired } = useConnection();

  // Briefly shown on launch while we check for a saved session — avoids a
  // flash of the login screen for someone who's already logged in.
  if (!authChecked) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color="#d1477a" />
      </View>
    );
  }

  if (!username) return <AuthScreen />;
  if (!paired) return <PairScreen />;
  return <MainScreens />;
}

export default function App() {
  return (
    <ConnectionProvider>
      <StatusBar style="dark" />
      <Root />
    </ConnectionProvider>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#fff" },
  loading: { flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: "#fff5f7" },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: "#ffe9ef",
  },
  headerTitle: { fontSize: 18, fontWeight: "700", color: "#d1477a" },
  headerRight: { flexDirection: "row", alignItems: "center", gap: 12 },
  headerRoom: { fontSize: 12, color: "#a05070" },
  logoutText: { fontSize: 12, color: "#a05070", textDecorationLine: "underline" },
  tabBar: {
    flexDirection: "row",
    borderTopWidth: 1,
    borderTopColor: "#f0d5dd",
    backgroundColor: "#fff",
  },
  tabButton: { flex: 1, alignItems: "center", paddingVertical: 8 },
  tabIcon: { fontSize: 22, opacity: 0.4 },
  tabIconActive: { opacity: 1 },
  tabLabel: { fontSize: 11, color: "#aaa", marginTop: 2 },
  tabLabelActive: { color: "#d1477a", fontWeight: "600" },
});
