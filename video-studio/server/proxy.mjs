import http from "node:http";

const PORT = Number(process.env.PORT || 3007);

const server = http.createServer(async (req, res) => {
  const u = new URL(req.url || "", "http://localhost");
  const target = u.searchParams.get("url");
  if (!target) {
    res.statusCode = 400;
    res.end("missing url");
    return;
  }
  const chunks = [];
  req.on("data", (c) => chunks.push(c));
  req.on("end", async () => {
    const body = Buffer.concat(chunks);
    const headers = {};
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

server.listen(PORT, "0.0.0.0", () => {
  console.log(`proxy listening on http://0.0.0.0:${PORT}`);
});