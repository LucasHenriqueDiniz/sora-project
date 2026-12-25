import React from "react";
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from "react-native";
import { THEME } from "@/data/phases/config";
import { useSettingsStore } from "@/lib/stores/settingsStore";

export default function Settings() {
  const { language, dialogSpeed, autoSkip, setLanguage, setDialogSpeed, setAutoSkip } = useSettingsStore();

  const languages = [
    { label: "English", value: "en" },
    { label: "Português", value: "pt" },
    { label: "日本語", value: "jp" },
  ];

  const speeds = [
    { label: "Instant", value: 0 },
    { label: "Fast", value: 30 },
    { label: "Normal", value: 50 },
    { label: "Slow", value: 80 },
  ];

  return (
    <ScrollView style={styles.container}>
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Language</Text>
        <View style={styles.optionsContainer}>
          {languages.map((lang) => (
            <TouchableOpacity
              key={lang.value}
              style={[styles.option, language === lang.value && styles.optionSelected]}
              onPress={() => setLanguage(lang.value)}
            >
              <Text style={[styles.optionText, language === lang.value && styles.optionTextSelected]}>{lang.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Dialog Speed</Text>
        <View style={styles.optionsContainer}>
          {speeds.map((speed) => (
            <TouchableOpacity
              key={speed.value}
              style={[styles.option, dialogSpeed === speed.value && styles.optionSelected]}
              onPress={() => setDialogSpeed(speed.value)}
            >
              <Text style={[styles.optionText, dialogSpeed === speed.value && styles.optionTextSelected]}>{speed.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Auto Skip</Text>
        <TouchableOpacity
          style={[styles.toggleButton, autoSkip && styles.toggleButtonActive]}
          onPress={() => setAutoSkip(!autoSkip)}
        >
          <Text style={styles.toggleText}>{autoSkip ? "ON" : "OFF"}</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
  },
  section: {
    marginBottom: 30,
  },
  sectionTitle: {
    color: THEME.colors.text.light,
    fontSize: 18,
    marginBottom: 15,
    fontWeight: "bold",
  },
  optionsContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginHorizontal: -5,
  },
  option: {
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    padding: 12,
    borderRadius: 8,
    minWidth: "30%",
    margin: 5,
    alignItems: "center",
  },
  optionSelected: {
    backgroundColor: THEME.colors.primary,
  },
  optionText: {
    color: THEME.colors.text.light,
    fontSize: 16,
    textAlign: "center",
  },
  optionTextSelected: {
    fontWeight: "bold",
  },
  toggleButton: {
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    padding: 15,
    borderRadius: 8,
    alignItems: "center",
    marginTop: 5,
  },
  toggleButtonActive: {
    backgroundColor: THEME.colors.primary,
  },
  toggleText: {
    color: THEME.colors.text.light,
    fontSize: 16,
  },
});
