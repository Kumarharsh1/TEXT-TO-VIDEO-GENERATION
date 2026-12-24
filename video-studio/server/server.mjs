// Production server: serves the built app and the provider proxy. No dependencies.
import http from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { proxy } from "./proxy.mjs";

const DIST = resolve(fileURLToPath(new URL("../dist", import.meta.url)));
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".svg": "image/svg+xml" };

http
  .createServer(async (req, res) => {
    const { pathname } = new URL(req.url || "/", "http://localhost");
    if (pathname === "/proxy") return proxy(req, res);
    let file = join(DIST, pathname === "/" ? "index.html" : pathname);
    if (!file.startsWith(DIST + sep)) file = join(DIST, "index.html");
    try {
      const body = await readFile(file);
      res.writeHead(200, { "content-type": TYPES[extname(file)] || "application/octet-stream", "x-content-type-options": "nosniff" });
      res.end(body);
    } catch {
      res.writeHead(404).end("not found");
    }
  })
  .listen(Number(process.env.PORT || 3006), "0.0.0.0", () => console.log("video studio listening"));
