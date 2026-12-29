import path from "path";
import { fileURLToPath } from "url";
import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Build satu file HTML mandiri (engine + episode ter-bundle) agar
// render-range.mjs cukup membuka file itu di Chromium headless,
// sama persis di lokal dan di runner GitHub Actions.
export default defineConfig({
  root: __dirname,
  plugins: [viteSingleFile()],
  build: {
    outDir: path.resolve(__dirname, "dist"),
    emptyOutDir: true,
    rollupOptions: {
      input: path.resolve(__dirname, "motormogok.html"),
    },
  },
});
