import { defineConfig } from "@playwright/test";
import local from "./playwright.config";

export default defineConfig({
  ...local,
  testDir: "tests/pages",
  use: { ...local.use, baseURL: "http://127.0.0.1:4174" },
  webServer: {
    command: "npm run preview -- --port 4174 --base /sdmodcheck/ --strictPort",
    url: "http://127.0.0.1:4174/sdmodcheck/",
    reuseExistingServer: false,
  },
});
