import React from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { colors, fonts } from "@/constants/theme";
import { click } from "@/lib/audio";
import { usePlayer } from "@/lib/player";
import { useSettings } from "@/lib/settings";
import { useWords } from "@/lib/words";
import Panel from "./Panel";

const SPEEDS = [60, 30, 12, 0];
const SIZES = [0.88, 1, 1.2, 1.45];
const NO_YES = [0, 1];
const options = (labels: string[], values: number[]) => labels.map((label, index) => ({ label, value: values[index] }));

export default function SettingsPanel({ onClose }: { onClose: () => void }) {
  const settings = useSettings();
  const set = useSettings.setState;
  const words = useWords();
  const { scenes } = usePlayer((state) => state.bundle.story);
  return (
    <Panel title={words.settings} onClose={onClose}>
      <Options label={words.textSpeed} options={options(words.speeds, SPEEDS)} value={settings.textSpeed} onChange={(textSpeed) => set({ textSpeed })} />
      <Options label={words.textSize} options={options(words.sizes, SIZES)} value={settings.textSize} onChange={(textSize) => set({ textSize })} />
      <Options label={words.skipWhat} options={options(words.skips, NO_YES)} value={settings.skipUnread ? 1 : 0} onChange={(value) => set({ skipUnread: value === 1 })} />
      {Object.values(scenes).some((scene) => scene.late) && <Options label={words.hurry} options={options(words.hurries, NO_YES)} value={settings.hurry ? 1 : 0} onChange={(value) => set({ hurry: value === 1 })} />}
      <Options label={words.motion} options={options(words.offOn, NO_YES)} value={settings.motion ? 1 : 0} onChange={(value) => set({ motion: value === 1 })} />
      <Volume label={words.music} value={settings.music} onChange={(music) => set({ music, muted: false })} />
      <Volume
        label={words.sounds}
        value={settings.sounds}
        onChange={(sounds) => {
          set({ sounds, muted: false });
          click();
        }}
      />
      <Volume label={words.voices} value={settings.voices} onChange={(voices) => set({ voices, muted: false })} />
      {Platform.OS === "web" && window.matchMedia("(hover: hover)").matches && <Keys />}
    </Panel>
  );
}

/** What the keys do, for whoever has them. */
function Keys() {
  const words = useWords();
  const keys = [
    [words.space, words.nextLine],
    ["←", words.back],
    ["A", words.auto],
    ["S", words.skip],
    ["H", words.hide],
    ["L", words.log],
    ["M", words.soundOff],
    ["Esc", words.menu],
  ];
  return (
    <View style={styles.group}>
      <Text style={styles.label}>{words.keys}</Text>
      <View style={styles.keys}>
        {keys.map(([key, does]) => (
          <View key={key} style={styles.does}>
            <Text style={styles.key}>{key}</Text>
            <Text style={styles.what}>{does}</Text>
          </View>
        ))}
      </View>
    </View>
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
  const words = useWords();
  return (
    <View style={styles.group}>
      <Text style={styles.label}>
        {label}
        {value === 0 && <Text style={styles.off}> {words.off}</Text>}
      </Text>
      <View style={styles.row}>
        {[0, 1, 2, 3, 4, 5].map((step) => (
          <Pressable
            key={step}
            accessibilityRole="button"
            accessibilityLabel={`${label} ${step}/5`}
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
  keys: { flexDirection: "row", flexWrap: "wrap", rowGap: 8 },
  does: { width: "50%", flexDirection: "row", alignItems: "center", gap: 8, paddingRight: 8 },
  key: { minWidth: 30, paddingHorizontal: 7, borderRadius: 8, overflow: "hidden", fontFamily: fonts.strong, fontSize: 13, lineHeight: 26, color: colors.cream, textAlign: "center", backgroundColor: colors.dusk },
  what: { flex: 1, fontFamily: fonts.text, fontSize: 14, lineHeight: 18, color: colors.haze },
});
