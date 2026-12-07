import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    // IPv4 loopback: on Windows "localhost" binds to ::1 only, which `adb reverse` (phone testing) can't reach
    host: "127.0.0.1",
    // Same-origin news feed in dev (mirrors the /news-rss rewrite in vercel.json)
    proxy: {
      "/news-rss": {
        target: "https://news.google.com",
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/news-rss/, "/rss"),
      },
    },
  },
  preview: {
    host: "127.0.0.1",
    proxy: {
      "/news-rss": {
        target: "https://news.google.com",
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/news-rss/, "/rss"),
      },
    },
  },
  build: {
    outDir: "dist",
    sourcemap: false,
    rollupOptions: {
      output: {
        // Keep the big SDKs in their own cacheable chunks
        manualChunks: {
          react: ["react", "react-dom"],
          genai: ["@google/genai"],
          supabase: ["@supabase/supabase-js"],
        },
      },
    },
  },
});
