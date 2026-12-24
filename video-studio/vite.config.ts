import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
// @ts-expect-error plain JavaScript module shared with the production server
import { proxy } from "./server/proxy.mjs";

const devProxy: Plugin = {
  name: "provider-proxy",
  configureServer(server) {
    server.middlewares.use("/proxy", proxy);
  },
};

export default defineConfig({
  plugins: [react(), devProxy],
  server: { port: 3006 },
});
