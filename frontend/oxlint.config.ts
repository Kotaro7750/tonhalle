import { defineConfig } from "oxlint";

export default defineConfig({
  plugins: ["typescript", "unicorn", "react", "oxc"],
  ignorePatterns: ["src/api/generated/**"],
});
