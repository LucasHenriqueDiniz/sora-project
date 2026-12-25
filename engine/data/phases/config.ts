// Game configuration constants
export const GAME_CONFIG = {
  // Visual settings
  DIALOG_ANIMATION_SPEED: 50, // ms per character
  TRANSITION_DURATION: 300, // ms for scene transitions
  AUTO_ADVANCE_DELAY: 3000, // 3 seconds between auto-advances

  // Game settings
  AUTO_SAVE_INTERVAL: 300000, // 5 minutes in ms
  MAX_SAVE_SLOTS: 5,

  // Character positions (simplified for portrait mode)
  CHARACTER_POSITIONS: {
    LEFT: "30%",
    RIGHT: "70%",
  },

  // UI settings
  DIALOG_BOX_OPACITY: 0.8,
  CHARACTER_SCALE: {
    DEFAULT: 1,
    HIGHLIGHTED: 1.05,
    BACKGROUND: 0.9,
  },
};

// Theme configuration
export const THEME = {
  colors: {
    primary: "#4a90e2",
    background: {
      menu: "rgba(0, 0, 0, 0.9)",
    },
    text: {
      light: "#ffffff",
      dark: "#000000",
      muted: "#999999",
    },
  },
  fonts: {
    menu: "SpaceMono",
  },
};
