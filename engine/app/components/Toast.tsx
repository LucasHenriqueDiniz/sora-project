import React, { useEffect } from "react";
import { View, Text, StyleSheet, Animated } from "react-native";
import { create } from "zustand";
import { THEME } from "@/data/phases/config";

interface ToastMessage {
  id: number;
  message: string;
  type: "success" | "error" | "info";
}

interface ToastStore {
  messages: ToastMessage[];
  addMessage: (message: string, type: ToastMessage["type"]) => void;
  removeMessage: (id: number) => void;
}

export const useToastStore = create<ToastStore>((set) => ({
  messages: [],
  addMessage: (message, type) => {
    const id = Date.now();
    set((state) => ({
      messages: [...state.messages, { id, message, type }],
    }));
    setTimeout(() => {
      set((state) => ({
        messages: state.messages.filter((msg) => msg.id !== id),
      }));
    }, 3000);
  },
  removeMessage: (id) =>
    set((state) => ({
      messages: state.messages.filter((msg) => msg.id !== id),
    })),
}));

export function Toast() {
  const messages = useToastStore((state) => state.messages);
  const fadeAnim = React.useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (messages.length > 0) {
      Animated.sequence([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.delay(2000),
        Animated.timing(fadeAnim, {
          toValue: 0,
          duration: 300,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [messages]);

  if (messages.length === 0) return null;

  return (
    <View style={styles.container}>
      {messages.map((msg) => (
        <Animated.View
          key={msg.id}
          style={[
            styles.toast,
            styles[msg.type],
            {
              opacity: fadeAnim,
              transform: [
                {
                  translateX: fadeAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [100, 0],
                  }),
                },
              ],
            },
          ]}
        >
          <Text style={styles.text}>{msg.message}</Text>
        </Animated.View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    top: 20,
    left: 20,
    zIndex: 9999,
  },
  toast: {
    padding: 15,
    borderRadius: 8,
    marginBottom: 10,
    minWidth: 250,
    maxWidth: 350,
  },
  success: {
    backgroundColor: "rgba(40, 167, 69, 0.9)",
  },
  error: {
    backgroundColor: "rgba(220, 53, 69, 0.9)",
  },
  info: {
    backgroundColor: "rgba(0, 123, 255, 0.9)",
  },
  text: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "500",
  },
});
