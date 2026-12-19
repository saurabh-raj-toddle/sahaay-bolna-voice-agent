import { defineConfig } from "vite";
export default defineConfig({
  publicDir: false,
  build: {
    emptyOutDir: false,
    lib: {
      entry: "packages/browser-sdk/index.ts",
      formats: ["iife"],
      name: "Sahaay",
      fileName: () => "sahaay.js",
    },
  },
});
