import { Platform, useWindowDimensions } from "react-native";

/** From this size on, a screen shows the same as a smaller one, only bigger. Whoever plays on it sits further away. */
const FULL = { width: 1000, height: 740 };

/** The size of the screen in the measures of the engine, and how much bigger each of them is drawn. */
export function useScreen() {
  const { width, height } = useWindowDimensions();
  const unit = Platform.OS === "web" ? Math.max(1, Math.min(width / FULL.width, height / FULL.height)) : 1;
  return { width: width / unit, height: height / unit, unit };
}
