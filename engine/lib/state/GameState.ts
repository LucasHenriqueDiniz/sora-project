export type CharacterStats = {
  affection: Record<string, number>;
  money: number;
  inventory: string[];
  flags: Record<string, boolean>;
  relationships: Record<string, number>;
};

export class GameStateManager {
  private static instance: GameStateManager;
  private stats: CharacterStats;

  private constructor() {
    // Initialize with default values
    this.stats = {
      affection: {},
      money: 0,
      inventory: [],
      flags: {},
      relationships: {},
    };
  }

  public static getInstance(): GameStateManager {
    if (!GameStateManager.instance) {
      GameStateManager.instance = new GameStateManager();
    }
    return GameStateManager.instance;
  }

  // Getters and setters for stats
  public getAffection(characterId: string): number {
    return this.stats.affection[characterId] || 0;
  }

  public changeAffection(characterId: string, amount: number): void {
    this.stats.affection[characterId] = (this.stats.affection[characterId] || 0) + amount;
  }

  public getMoney(): number {
    return this.stats.money;
  }

  public changeMoney(amount: number): void {
    this.stats.money += amount;
  }

  public addInventoryItem(item: string): void {
    this.stats.inventory.push(item);
  }

  public removeInventoryItem(item: string): void {
    this.stats.inventory = this.stats.inventory.filter((i) => i !== item);
  }

  public setFlag(flag: string, value: boolean): void {
    this.stats.flags[flag] = value;
  }

  public getFlag(flag: string): boolean {
    return this.stats.flags[flag] || false;
  }

  // Save/Load functionality
  public saveToStorage(): void {
    try {
      const serializedState = JSON.stringify(this.stats);
      localStorage.setItem("gameState", serializedState);
    } catch (error) {
      console.error("Error saving game state:", error);
    }
  }

  public loadFromStorage(): void {
    try {
      const serializedState = localStorage.getItem("gameState");
      if (serializedState) {
        this.stats = JSON.parse(serializedState);
      }
    } catch (error) {
      console.error("Error loading game state:", error);
    }
  }

  // Reset game state
  public reset(): void {
    this.stats = {
      affection: {},
      money: 0,
      inventory: [],
      flags: {},
      relationships: {},
    };
  }
}

// Create a hook for easy access to game state
export function useGameState() {
  return GameStateManager.getInstance();
}
