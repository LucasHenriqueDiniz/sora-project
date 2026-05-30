import { Audio, AVPlaybackSource } from "expo-av";

class SoundManager {
  private backgroundMusic: Audio.Sound | null = null;
  private soundEffect: Audio.Sound | null = null;
  private voiceover: Audio.Sound | null = null;
  private initialized: boolean = false;

  async init() {
    if (this.initialized) return;

    try {
      await Audio.setAudioModeAsync({
        playsInSilentModeIOS: true,
        staysActiveInBackground: true,
        shouldDuckAndroid: true,
      });
      this.initialized = true;
    } catch (error) {
      console.error("Failed to initialize audio:", error);
    }
  }

  async playBackgroundMusic(audioPath: AVPlaybackSource) {
    try {
      console.log("Playing background music:", audioPath);
      if (this.backgroundMusic) {
        console.log("Stopping previous background music");
        await this.backgroundMusic.unloadAsync();
      }
      const { sound } = await Audio.Sound.createAsync(audioPath, {
        shouldPlay: true,
        isLooping: true,
        volume: 0.5,
      });
      this.backgroundMusic = sound;
      console.log("Background music started successfully");
    } catch (error) {
      console.error("Error playing background music:", error);
    }
  }

  async playSound(audioPath: AVPlaybackSource) {
    try {
      const { sound } = await Audio.Sound.createAsync(audioPath, { shouldPlay: true });
      sound.setOnPlaybackStatusUpdate(async (status) => {
        if (status.isLoaded && !status.isPlaying) {
          await sound.unloadAsync();
        }
      });
    } catch (error) {
      console.error("Error playing sound effect:", error);
    }
  }

  async playVoiceover(audioPath: AVPlaybackSource) {
    try {
      await this.stopVoiceover();
      const { sound } = await Audio.Sound.createAsync(audioPath, { shouldPlay: true });
      this.voiceover = sound;
    } catch (error) {
      console.error("Error playing voiceover:", error);
    }
  }

  async stopVoiceover() {
    if (this.voiceover) {
      await this.voiceover.stopAsync();
      await this.voiceover.unloadAsync();
      this.voiceover = null;
    }
  }

  async cleanup() {
    if (this.backgroundMusic) {
      await this.backgroundMusic.unloadAsync();
      this.backgroundMusic = null;
    }
    if (this.soundEffect) {
      await this.soundEffect.unloadAsync();
      this.soundEffect = null;
    }
    await this.stopVoiceover();
  }
}

export const soundManager = new SoundManager();
