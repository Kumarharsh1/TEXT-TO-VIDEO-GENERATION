// Forwards browser requests to provider APIs that do not allow cross-origin calls.
// Only the hosts below are reachable, so this can't be used as an open relay.
const HOSTS = new Set(["api.openai.com", "api.stability.ai", "api.replicate.com", "queue.fal.run", "api.dev.runwayml.com"]);
const FORWARD = ["authorization", "content-type", "accept", "prefer", "x-runway-version"];
const MAX_BODY = 25 * 1024 * 1024;

export function allowedTarget(raw) {
  try {
    const u = new URL(raw);
    return u.protocol === "https:" && !u.port && !u.username && HOSTS.has(u.hostname) ? u : null;
  } catch {
    return null;
  }
}

export async function proxy(req, res) {
  const reply = (status, text) => {
    res.statusCode = status;
    res.setHeader("content-type", "text/plain");
    res.end(text);
  };
  // Browsers mark cross-site calls; only this app's own pages may use the proxy.
  if (req.headers["sec-fetch-site"] && req.headers["sec-fetch-site"] !== "same-origin") return reply(403, "cross-site request refused");
  const target = allowedTarget(new URL(req.url || "", "http://localhost").searchParams.get("url") || "");
  if (!target) return reply(403, "target not allowed");
  try {
    const chunks = [];
    let size = 0;
    for await (const c of req) {
      size += c.length;
      if (size > MAX_BODY) return reply(413, "request too large");
      chunks.push(c);
    }
    const headers = {};
    for (const k of FORWARD) if (req.headers[k]) headers[k] = req.headers[k];
    const r = await fetch(target, {
      method: req.method,
      headers,
      body: req.method === "GET" || req.method === "HEAD" ? undefined : Buffer.concat(chunks),
      redirect: "error",
      signal: AbortSignal.timeout(180_000),
    });
    res.statusCode = r.status;
    const type = r.headers.get("content-type");
    if (type) res.setHeader("content-type", type);
    res.end(Buffer.from(await r.arrayBuffer()));
  } catch (e) {
    reply(502, "upstream request failed: " + (e?.name || "error"));
  }
}
