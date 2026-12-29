import { LinearGradient } from "expo-linear-gradient";
import React, { useEffect, useRef, useState } from "react";
import { Animated, Platform, StyleSheet } from "react-native";
import { TINTS } from "@core/look.ts";
import { LIGHTS, type Light } from "@core/types.ts";

const Gradient = Animated.createAnimatedComponent(LinearGradient);

interface Props {
  light: Light;
  /** Over the place alone, or, thinner, over everything. */
  on: "place" | "all";
  /** From 0 to 1, for a light that comes and goes. */
  shown?: Animated.Value;
}

/** The light over a picture. */
export default function Tint({ light, on, shown }: Props) {
  const tint = TINTS[light];
  // Where colours cannot be multiplied, a thinner layer does nearly the same.
  const strength = tint[on] * (Platform.OS === "web" ? 1 : 0.62);
  return (
    <Gradient
      pointerEvents="none"
      colors={[tint.top, tint.bottom]}
      style={[StyleSheet.absoluteFill, { opacity: shown ? Animated.multiply(shown, strength) : strength }, Platform.OS === "web" && (styles.multiply as object)]}
    />
  );
}

/** The light over everyone on stage. One gives way to the next. */
export function Lighting({ light, cut }: { light?: Light; cut: boolean }) {
  return LIGHTS.map((one) => <Lamp key={one} light={one} on={one === light} cut={cut} />);
}

function Lamp({ light, on, cut }: { light: Light; on: boolean; cut: boolean }) {
  const shown = useRef(new Animated.Value(on ? 1 : 0)).current;
  const [there, setThere] = useState(on);
  useEffect(() => {
    if (on) setThere(true);
    const animation = Animated.timing(shown, { toValue: on ? 1 : 0, duration: cut ? 0 : 450, useNativeDriver: true });
    animation.start(({ finished }) => finished && setThere(on));
    return () => animation.stop();
  }, [on, cut, shown]);
  return there && <Tint light={light} on="all" shown={shown} />;
}

const styles = StyleSheet.create({ multiply: { mixBlendMode: "multiply" } as object });
