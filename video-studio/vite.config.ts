import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [
    react(),
    {
      name: "proxy-middleware",
      configureServer(server) {
        server.middlewares.use("/proxy", async (req, res) => {
          const u = new URL(req.url || "", "http://localhost");
          const target = u.searchParams.get("url");
          if (!target) {
            res.statusCode = 400;
            res.end("missing url");
            return;
          }
          const chunks: Buffer[] = [];
          req.on("data", (c) => chunks.push(c));
          req.on("end", async () => {
            const body = Buffer.concat(chunks);
            const headers: Record<string, string> = {};
            for (const [k, v] of Object.entries(req.headers)) {
              if (k.toLowerCase() === "host" || k.toLowerCase() === "connection") continue;
              if (typeof v === "string") headers[k] = v;
            }
            try {
              const r = await fetch(target, {
                method: req.method,
                headers,
                body: body.length && req.method !== "GET" && req.method !== "HEAD" ? body : undefined,
              });
              res.statusCode = r.status;
              r.headers.forEach((v, k) => {
                const kl = k.toLowerCase();
                if (kl === "transfer-encoding" || kl === "content-encoding" || kl === "content-length") return;
                res.setHeader(k, v);
              });
              const ab = await r.arrayBuffer();
              res.end(Buffer.from(ab));
            } catch (e) {
              res.statusCode = 502;
              res.end(String(e));
            }
          });
        });
      },
    },
  ],
  server: { host: "0.0.0.0", port: 3006 },
  build: { outDir: "dist" },
});