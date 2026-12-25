export interface MenuItem {
  id: string;
  label: string;
  action: () => void;
}

export interface GameState {
  isPaused: boolean;
  currentPhase: string;
  currentScene: number;
  playerName: string;
  // Add more game state as needed
}
