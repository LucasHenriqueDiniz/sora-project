import React, { useEffect, useRef, useState } from "react";
import { Animated, Image, StyleSheet } from "react-native";
import { backgrounds } from "@/data/backgrounds";

/** The place behind the scene. A new one fades in over the old one. */
export default function Backdrop({ name }: { name: string }) {
  const [below, setBelow] = useState(name);
  const fade = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (name === below) return;
    fade.setValue(0);
    const animation = Animated.timing(fade, { toValue: 1, duration: 450, useNativeDriver: true });
    animation.start(({ finished }) => finished && setBelow(name));
    return () => animation.stop();
  }, [name, below, fade]);

  return (
    <>
      <Image source={image(below)} style={styles.image} resizeMode="cover" fadeDuration={0} />
      {name !== below && <Animated.Image source={image(name)} style={[styles.image, { opacity: fade }]} resizeMode="cover" fadeDuration={0} />}
    </>
  );
}

const image = (name: string) => backgrounds[name as keyof typeof backgrounds];

const styles = StyleSheet.create({
  image: { position: "absolute", top: 0, left: 0, width: "100%", height: "100%" },
});
