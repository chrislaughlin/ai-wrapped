import { defineConfig } from "vite"
import react from "@vitejs/plugin-react"
import { fileURLToPath } from "node:url"

// Point at the package folder so we can import individual icon modules.
// The published exports map does not expose those files, and the barrel entry
// pulls Avatar/Combine, which depend on @lobehub/ui.
const lobeIcons = fileURLToPath(new URL("./node_modules/@lobehub/icons", import.meta.url))

export default defineConfig({
  root: "site",
  plugins: [react()],
  resolve: {
    alias: {
      "@lobehub/icons": lobeIcons,
    },
  },
  server: { port: 5173 },
  preview: { port: 4173 },
  build: { outDir: "../dist", emptyOutDir: true },
})
