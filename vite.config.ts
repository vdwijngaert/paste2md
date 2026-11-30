import { defineConfig } from "vitest/config";

export default defineConfig({
  base: "/paste2md/",
  test: {
    environment: "jsdom",
    passWithNoTests: true,
  },
});
