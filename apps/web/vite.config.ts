import { reactRouter } from "@react-router/dev/vite";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [tailwindcss(), reactRouter()],
  // Sin esto el servidor carga los ~4.500 ficheros de iconos al arrancar (30 s en Cloud Run).
  ssr: { noExternal: ["@phosphor-icons/react"] },
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./app", import.meta.url)),
      "~": fileURLToPath(new URL("../..", import.meta.url)),
    },
    tsconfigPaths: true,
  },
});
