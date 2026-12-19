import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
export default defineConfig(({ mode }) => ({
  base: mode === "pages" ? "/sdmodcheck/" : "/",
  plugins: [react()],
  build: { sourcemap: false },
}));
