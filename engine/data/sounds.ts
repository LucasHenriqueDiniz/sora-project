type SoundAsset = number; // For required assets

export const soundEffects: Record<string, SoundAsset> = {
  click: require("@/assets/audio/effects/click.mp3"),
  cash_register_open: require("@/assets/audio/effects/Cash Register Drawer Opening.wav"),
  cash_register_close: require("@/assets/audio/effects/Cash Register Drawer Closing.wav"),
  store_ambience_A: require("@/assets/audio/effects/Store Ambience 1.wav"),
  store_ambience_B: require("@/assets/audio/effects/Store Ambience 2.wav"),
  coins_falling_on_counter: require("@/assets/audio/effects/coins-falling-on-counter.wav"),
  giving_coins: require("@/assets/audio/effects/Giving Coins.wav"),
  register_scan: require("@/assets/audio/effects/Register Scan.wav"),
  school_bell: require("@/assets/audio/effects/school-bell.mp3"),
  fart: require("@/assets/audio/effects/fart.mp3"),
  door_close: require("@/assets/audio/effects/door-close.mp3"),
} as const;

export const musics: Record<string, SoundAsset> = {
  main_theme: require("@/assets/audio/music/Jazzy Shop.wav"),
  music_a: require("@/assets/audio/music/Poppy Shop.wav"),
  music_b: require("@/assets/audio/music/Quircky Shop.wav"),
} as const;

export const voices: Record<string, SoundAsset> = {
  aiko_hello: require("@/assets/audio/voices/aiko/01-hello.wav"),
  aiko_laugh: require("@/assets/audio/voices/aiko/02-laughter.wav"),
  aiko_kinda_of_thing_you_into: require("@/assets/audio/voices/aiko/03-oh is this the kinda thing you're into.wav"),
  aiko_what: require("@/assets/audio/voices/aiko/01-what.wav"),
  aiko_dont_wanna_talk_right_now: require("@/assets/audio/voices/aiko/02-i don't wanna talk right now.wav"),
  aiko_i_love_you: require("@/assets/audio/voices/aiko/03-i love you (confession).wav"),
  aiko_thank_you: require("@/assets/audio/voices/aiko/03-thank you.wav"),
  aiko_actually: require("@/assets/audio/voices/aiko/02-actually.wav"),
} as const;
