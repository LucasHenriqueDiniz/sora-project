import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";
import { stories } from "./server";

const host = process.env.TAURI_DEV_HOST;

// https://vitejs.dev/config/
export default defineConfig(async () => ({
  // SORA_STORIES is another folder of stories, to try things without touching the ones here.
  plugins: [react(), stories(path.resolve(__dirname, process.env.SORA_STORIES ?? "../stories"))],
  resolve: {
    alias: {
      "@core": path.resolve(__dirname, "../core"),
      "@engine": path.resolve(__dirname, "../engine"),
    },
  },
  // Vite options tailored for Tauri development and only applied in `tauri dev` or `tauri build`
  //
  // 1. prevent vite from obscuring rust errors
  clearScreen: false,
  // 2. tauri expects a fixed port, fail if that port is not available
  server: {
    port: 1420,
    strictPort: true,
    // No other site may talk to the server: it writes files.
    cors: false,
    // The rules come from core/, and the fonts from the engine next door.
    fs: { allow: [".."] },
    host: host || false,
    hmr: host
      ? {
          protocol: "ws",
          host,
          port: 1421,
        }
      : undefined,
    watch: {
      // 3. tell vite to ignore watching `src-tauri`
      ignored: ["**/src-tauri/**"],
    },
  },
}));
