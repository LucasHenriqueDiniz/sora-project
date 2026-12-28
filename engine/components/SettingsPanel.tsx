import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors, fonts } from "@/constants/theme";
import { playSound } from "@/lib/audio";
import { useSettingsStore } from "@/lib/stores/settingsStore";
import Panel from "./Panel";

const SPEEDS = [
  { label: "Slow", value: 60 },
  { label: "Normal", value: 30 },
  { label: "Fast", value: 12 },
  { label: "Instant", value: 0 },
];

export default function SettingsPanel({ onClose }: { onClose: () => void }) {
  const settings = useSettingsStore();
  return (
    <Panel title="Settings" onClose={onClose}>
      <Options label="Text speed" options={SPEEDS} value={settings.dialogSpeed} onChange={settings.setDialogSpeed} />
      <Options
        label="Turn the page by itself"
        options={[
          { label: "Off", value: 0 },
          { label: "On", value: 1 },
        ]}
        value={settings.autoSkip ? 1 : 0}
        onChange={(value) => settings.setAutoSkip(value === 1)}
      />
      <Volume label="Music" value={settings.musicVolume} onChange={settings.setMusicVolume} />
      <Volume
        label="Sounds and voices"
        value={settings.soundVolume}
        onChange={(volume) => {
          settings.setSoundVolume(volume);
          playSound("giving_coins");
        }}
      />
    </Panel>
  );
}

interface OptionsProps {
  label: string;
  options: { label: string; value: number }[];
  value: number;
  onChange: (value: number) => void;
}

function Options({ label, options, value, onChange }: OptionsProps) {
  return (
    <View style={styles.group}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.row}>
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <Pressable
              key={option.label}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              onPress={() => onChange(option.value)}
              style={[styles.option, selected && styles.selected]}
            >
              <Text style={[styles.optionText, selected && styles.selectedText]} numberOfLines={1}>
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function Volume({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  return (
    <View style={styles.group}>
      <Text style={styles.label}>
        {label}
        {value === 0 && <Text style={styles.off}> off</Text>}
      </Text>
      <View style={styles.row}>
        {[0, 1, 2, 3, 4, 5].map((step) => (
          <Pressable
            key={step}
            accessibilityRole="button"
            accessibilityLabel={`${label} ${step} of 5`}
            onPress={() => onChange(step)}
            style={styles.pip}
          >
            {step === 0 ? (
              <Text style={[styles.mute, value === 0 && { color: colors.coral }]}>0</Text>
            ) : (
              <View style={[styles.bar, { height: 10 + step * 4 }, step <= value && styles.barOn]} />
            )}
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: 8, marginBottom: 6 },
  label: { fontFamily: fonts.strong, fontSize: 15, color: colors.haze },
  off: { color: colors.coral },
  row: { flexDirection: "row", gap: 6, alignItems: "flex-end" },
  option: { flex: 1, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: colors.dusk },
  selected: { backgroundColor: colors.coral },
  optionText: { fontFamily: fonts.strong, fontSize: 14, color: colors.cream },
  selectedText: { color: colors.ink },
  pip: { flex: 1, height: 44, justifyContent: "center", alignItems: "center" },
  bar: { width: "100%", borderRadius: 6, backgroundColor: colors.dusk },
  barOn: { backgroundColor: colors.sky },
  mute: { fontFamily: fonts.strong, fontSize: 16, color: colors.haze },
});
