import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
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
