import { defineConfig } from "vitest/config";

// Pure layout/keyboard tests; no terminal needed.
export default defineConfig({
  test: {
    include: ["src/**/*.test.ts"],
  },
});
