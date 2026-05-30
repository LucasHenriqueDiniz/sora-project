import { Audio, AVPlaybackSource } from "expo-av";

let backgroundMusic: Audio.Sound | null = null;
let soundEffect: Audio.Sound | null = null;

export async function playBackgroundMusic(audioPath: AVPlaybackSource) {
  try {
    if (backgroundMusic) {
      await backgroundMusic.unloadAsync();
    }

    const { sound } = await Audio.Sound.createAsync(audioPath, { shouldPlay: true, isLooping: true });

    backgroundMusic = sound;
  } catch (error) {
    console.error("Error playing background music:", error);
  }
}

export async function playSound(audioPath: AVPlaybackSource) {
  try {
    if (soundEffect) {
      await soundEffect.unloadAsync();
    }

    const { sound } = await Audio.Sound.createAsync(audioPath, { shouldPlay: true });

    soundEffect = sound;

    sound.setOnPlaybackStatusUpdate(async (status) => {
      if (status.isLoaded && !status.isPlaying) {
        await sound.unloadAsync();
      }
    });
  } catch (error) {
    console.error("Error playing sound effect:", error);
  }
}

export async function stopBackgroundMusic() {
  if (backgroundMusic) {
    await backgroundMusic.stopAsync();
    await backgroundMusic.unloadAsync();
    backgroundMusic = null;
  }
}

export default {
  playBackgroundMusic,
  playSound,
  stopBackgroundMusic,
};
