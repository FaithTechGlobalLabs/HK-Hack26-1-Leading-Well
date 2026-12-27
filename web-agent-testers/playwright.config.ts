import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  reporter: "list",
  use: { baseURL: process.env.BASE_URL ?? "http://localhost:3218" },
  projects: [
    { name: "chromium", testMatch: /(nadia|arjun)-.*\.spec\.ts/ },
    { name: "webkit", testMatch: /tom-.*\.spec\.ts/ },
  ],
});
