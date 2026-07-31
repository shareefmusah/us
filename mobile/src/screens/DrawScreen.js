import React, { useState, useRef, useEffect, useCallback } from "react";
import { View, StyleSheet, TouchableOpacity, Text, PanResponder } from "react-native";
import Svg, { Polyline } from "react-native-svg";
import { useConnection } from "../context/ConnectionContext";

// How this works:
// - Coordinates are normalized to 0..1 based on canvas size before sending,
//   and scaled back up using the receiver's own canvas size when drawing.
//   This means it looks right even if your phone and hers have different
//   screen sizes.
// - "draw:start" begins a new stroke, "draw:point" appends to it,
//   "draw:end" closes it off. The receiving side just keeps appending
//   points to the matching stroke id, which is what makes it feel live.

const MY_COLOR = "#d1477a";
const THEIR_COLOR = "#4a7fd1";
const STROKE_WIDTH = 4;

function makeStrokeId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export default function DrawScreen() {
  const { emitDrawStart, emitDrawPoint, emitDrawEnd, emitDrawClear, setDrawListeners } =
    useConnection();

  const [myStrokes, setMyStrokes] = useState([]); // finished + in-progress strokes I've drawn
  const [theirStrokes, setTheirStrokes] = useState([]); // strokes she's drawn, live

  const canvasSize = useRef({ width: 1, height: 1 });
  const currentStrokeId = useRef(null);

  // --- Handle incoming strokes from her ---
  useEffect(() => {
    setDrawListeners({
      onStart: ({ strokeId, x, y }) => {
        const { width, height } = canvasSize.current;
        setTheirStrokes((prev) => [
          ...prev,
          { id: strokeId, points: [{ x: x * width, y: y * height }] },
        ]);
      },
      onPoint: ({ strokeId, x, y }) => {
        const { width, height } = canvasSize.current;
        setTheirStrokes((prev) =>
          prev.map((s) =>
            s.id === strokeId
              ? { ...s, points: [...s.points, { x: x * width, y: y * height }] }
              : s
          )
        );
      },
      onEnd: () => {
        // Nothing extra needed — the stroke is already complete in state.
      },
      onClear: () => {
        setTheirStrokes([]);
      },
    });
    return () => setDrawListeners(null);
  }, [setDrawListeners]);

  // --- Handle my own touches ---
  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (evt) => {
        const { locationX, locationY } = evt.nativeEvent;
        const { width, height } = canvasSize.current;
        const strokeId = makeStrokeId();
        currentStrokeId.current = strokeId;

        setMyStrokes((prev) => [...prev, { id: strokeId, points: [{ x: locationX, y: locationY }] }]);
        emitDrawStart({ strokeId, x: locationX / width, y: locationY / height });
      },
      onPanResponderMove: (evt) => {
        const { locationX, locationY } = evt.nativeEvent;
        const { width, height } = canvasSize.current;
        const strokeId = currentStrokeId.current;
        if (!strokeId) return;

        setMyStrokes((prev) =>
          prev.map((s) =>
            s.id === strokeId ? { ...s, points: [...s.points, { x: locationX, y: locationY }] } : s
          )
        );
        emitDrawPoint({ strokeId, x: locationX / width, y: locationY / height });
      },
      onPanResponderRelease: () => {
        if (currentStrokeId.current) {
          emitDrawEnd({ strokeId: currentStrokeId.current });
          currentStrokeId.current = null;
        }
      },
    })
  ).current;

  const handleLayout = useCallback((e) => {
    canvasSize.current = {
      width: e.nativeEvent.layout.width,
      height: e.nativeEvent.layout.height,
    };
  }, []);

  const handleClear = () => {
    setMyStrokes([]);
    setTheirStrokes([]);
    emitDrawClear();
  };

  const pointsToString = (points) => points.map((p) => `${p.x},${p.y}`).join(" ");

  return (
    <View style={styles.container}>
      <View style={styles.canvasWrap} onLayout={handleLayout} {...panResponder.panHandlers}>
        <Svg style={StyleSheet.absoluteFill}>
          {theirStrokes.map((s) => (
            <Polyline
              key={s.id}
              points={pointsToString(s.points)}
              fill="none"
              stroke={THEIR_COLOR}
              strokeWidth={STROKE_WIDTH}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}
          {myStrokes.map((s) => (
            <Polyline
              key={s.id}
              points={pointsToString(s.points)}
              fill="none"
              stroke={MY_COLOR}
              strokeWidth={STROKE_WIDTH}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}
        </Svg>
      </View>

      <View style={styles.toolbar}>
        <View style={styles.legend}>
          <View style={[styles.legendDot, { backgroundColor: MY_COLOR }]} />
          <Text style={styles.legendText}>You</Text>
          <View style={[styles.legendDot, { backgroundColor: THEIR_COLOR, marginLeft: 16 }]} />
          <Text style={styles.legendText}>Her</Text>
        </View>
        <TouchableOpacity style={styles.clearButton} onPress={handleClear}>
          <Text style={styles.clearButtonText}>Clear</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff" },
  canvasWrap: { flex: 1, backgroundColor: "#fffdfb" },
  toolbar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 14,
    borderTopWidth: 1,
    borderTopColor: "#f0d5dd",
    backgroundColor: "#fff5f7",
  },
  legend: { flexDirection: "row", alignItems: "center" },
  legendDot: { width: 10, height: 10, borderRadius: 5, marginRight: 6 },
  legendText: { fontSize: 13, color: "#666" },
  clearButton: { paddingHorizontal: 16, paddingVertical: 8, backgroundColor: "#eee", borderRadius: 20 },
  clearButtonText: { fontSize: 13, fontWeight: "600", color: "#555" },
});
