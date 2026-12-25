import React, { useState, useEffect, useRef } from "react";
import { Text, Animated } from "react-native";
import { useSettingsStore } from "@/lib/stores/settingsStore";
import { TextEffect } from "@/lib/types/game";
import { useDialog } from "@/lib/contexts/DialogContext";

interface Props {
  text: string;
  style?: any;
  effects?: TextEffect[];
  onFinishTyping?: () => void;
  id?: string;
}

export default function AnimatedText({ text, style, effects, onFinishTyping, id = "default" }: Props) {
  const [displayedText, setDisplayedText] = useState("");
  const [isAnimating, setIsAnimating] = useState(false);
  const dialogSpeed = useSettingsStore((state) => state.dialogSpeed);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const { registerSkipCallback, unregisterSkipCallback } = useDialog();

  // Animações
  const shakeAnimation = React.useRef(new Animated.Value(0)).current;
  const glowAnimation = React.useRef(new Animated.Value(0)).current;
  const rainbowAnimation = React.useRef(new Animated.Value(0)).current;

  const startAnimations = () => {
    effects?.forEach((effect) => {
      switch (effect.type) {
        case "shake":
          startShakeAnimation();
          break;
        case "glow":
          startGlowAnimation();
          break;
        case "rainbow":
          startRainbowAnimation();
          break;
      }
    });
  };

  const startShakeAnimation = () => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(shakeAnimation, {
          toValue: 1,
          duration: 100,
          useNativeDriver: true,
        }),
        Animated.timing(shakeAnimation, {
          toValue: -1,
          duration: 100,
          useNativeDriver: true,
        }),
        Animated.timing(shakeAnimation, {
          toValue: 0,
          duration: 100,
          useNativeDriver: true,
        }),
      ])
    ).start();
  };

  const startGlowAnimation = () => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(glowAnimation, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: false,
        }),
        Animated.timing(glowAnimation, {
          toValue: 0,
          duration: 1000,
          useNativeDriver: false,
        }),
      ])
    ).start();
  };

  const startRainbowAnimation = () => {
    Animated.loop(
      Animated.timing(rainbowAnimation, {
        toValue: 1,
        duration: 2000,
        useNativeDriver: false,
      })
    ).start();
  };

  const getAnimatedStyle = () => {
    const animatedStyles: any[] = [];

    effects?.forEach((effect) => {
      switch (effect.type) {
        case "shake":
          animatedStyles.push({
            transform: [{ translateX: shakeAnimation }],
          });
          break;
        case "glow":
          animatedStyles.push({
            textShadowColor: glowAnimation.interpolate({
              inputRange: [0, 1],
              outputRange: ["transparent", effect.color || "#fff"],
            }),
            textShadowRadius: glowAnimation.interpolate({
              inputRange: [0, 1],
              outputRange: [0, effect.intensity || 10],
            }),
          });
          break;
        case "rainbow":
          animatedStyles.push({
            color: rainbowAnimation.interpolate({
              inputRange: [0, 0.33, 0.66, 1],
              outputRange: ["#ff0000", "#00ff00", "#0000ff", "#ff0000"],
            }),
          });
          break;
      }
    });

    return Object.assign({}, style, ...animatedStyles);
  };

  const completeAnimation = () => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    setDisplayedText(text);
    setIsAnimating(false);
    if (onFinishTyping) {
      onFinishTyping();
    }
  };

  useEffect(() => {
    if (isAnimating) {
      registerSkipCallback(id, completeAnimation);
    }
    return () => {
      unregisterSkipCallback(id);
    };
  }, [isAnimating, id]);

  useEffect(() => {
    if (dialogSpeed === 0) {
      setDisplayedText(text);
      setIsAnimating(false);
      setTimeout(() => {
        if (onFinishTyping) {
          onFinishTyping();
        }
      }, 50);
      return;
    }

    setIsAnimating(true);
    let currentIndex = 0;

    intervalRef.current = setInterval(() => {
      if (currentIndex <= text.length) {
        setDisplayedText(text.slice(0, currentIndex));
        currentIndex++;
      } else {
        completeAnimation();
      }
    }, dialogSpeed);

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [text, dialogSpeed]);

  useEffect(() => {
    if (effects?.length) {
      startAnimations();
    }
  }, [effects]);

  return <Animated.Text style={getAnimatedStyle()}>{displayedText}</Animated.Text>;
}
