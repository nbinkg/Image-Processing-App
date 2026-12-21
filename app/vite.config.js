import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL(".", import.meta.url));
export default defineConfig({
  server: {
    fs: {
      strict: true,
      allow: [root, root + "../node_modules"],
      deny: [
        "**/private-qa/**",
        "**/effect-still-codex-handoff-v2-qa/**",
        "**/.private/**",
        "**/.env*",
        "**/.git/**",
      ],
    },
  },
});
