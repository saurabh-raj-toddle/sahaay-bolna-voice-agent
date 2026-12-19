import { defineConfig } from "vite";
import tailwind from "@tailwindcss/vite";
export default defineConfig({
  root: "apps/demo-web",
  plugins: [tailwind()],
  build: { outDir: "../../dist", emptyOutDir: true },
});
