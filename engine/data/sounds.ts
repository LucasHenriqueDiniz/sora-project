type SoundAsset = number; // For required assets

export const soundEffects: Record<string, SoundAsset> = {
  click: require("@/assets/audio/effects/click.mp3"),
  cash_register_open: require("@/assets/audio/effects/cash-register-opening.mp3"),
  cash_register_close: require("@/assets/audio/effects/cash-register-closing.mp3"),
  store_ambience_A: require("@/assets/audio/effects/store-ambience-1.mp3"),
  store_ambience_B: require("@/assets/audio/effects/store-ambience-2.mp3"),
  coins_falling_on_counter: require("@/assets/audio/effects/coins-falling-on-counter.mp3"),
  giving_coins: require("@/assets/audio/effects/giving-coins.mp3"),
  register_scan: require("@/assets/audio/effects/register-scan.mp3"),
  school_bell: require("@/assets/audio/effects/school-bell.mp3"),
  fart: require("@/assets/audio/effects/fart.mp3"),
  door_close: require("@/assets/audio/effects/door-close.mp3"),
} as const;

export const musics: Record<string, SoundAsset> = {
  main_theme: require("@/assets/audio/music/jazzy-shop.mp3"),
  music_a: require("@/assets/audio/music/poppy-shop.mp3"),
  music_b: require("@/assets/audio/music/quirky-shop.mp3"),
} as const;

export const voices: Record<string, SoundAsset> = {
  aiko_hello: require("@/assets/audio/voices/hello.mp3"),
  aiko_laugh: require("@/assets/audio/voices/laughter.mp3"),
  aiko_kinda_of_thing_you_into: require("@/assets/audio/voices/kinda-thing-youre-into.mp3"),
  aiko_what: require("@/assets/audio/voices/what.mp3"),
  aiko_dont_wanna_talk_right_now: require("@/assets/audio/voices/dont-wanna-talk.mp3"),
  aiko_i_love_you: require("@/assets/audio/voices/i-love-you.mp3"),
  aiko_thank_you: require("@/assets/audio/voices/thank-you.mp3"),
  aiko_actually: require("@/assets/audio/voices/actually.mp3"),
} as const;
