export function getProxyUrl(): string {
  try {
    const saved = localStorage.getItem("vs_proxy_url");
    if (saved && saved.trim()) return saved.trim();
  } catch {
    // ignore
  }
  // In dev and in `vite preview`, a proxy is served at /proxy on the same origin.
  if (typeof window !== "undefined" && window.location && window.location.protocol !== "file:") {
    return "/proxy";
  }
  if (import.meta.env.DEV) return "/proxy";
  return "";
}

export function setProxyUrl(url: string) {
  try { localStorage.setItem("vs_proxy_url", url); } catch { /* ignore */ }
}

function toUrlString(input: RequestInfo | URL): string {
  if (typeof input === "string") return input;
  if (input instanceof URL) return input.toString();
  if (typeof (input as any)?.url === "string") return (input as any).url;
  return String(input);
}

export async function pfetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const target = toUrlString(input);
  // Only proxy http(s) targets; leave data/blob/file alone.
  if (!/^https?:/i.test(target)) {
    return fetch(input as any, init);
  }

  const proxy = getProxyUrl();
  const candidates: string[] = [];
  if (proxy) candidates.push(proxy);
  if (proxy !== "/proxy" && typeof window !== "undefined" && window.location?.protocol !== "file:") {
    candidates.push("/proxy");
  }

  let lastErr: unknown = null;
  for (const base of candidates) {
    const b = base.replace(/\/+$/, "");
    try {
      return await fetch(`${b}?url=${encodeURIComponent(target)}`, init);
    } catch (e) {
      lastErr = e;
    }
  }

  // Final attempt: direct call (may be blocked by CORS, but try).
  try {
    return await fetch(target, init);
  } catch (e) {
    lastErr = e;
  }

  const hint = "Network/CORS error. Run the dev server (bun run dev) or the proxy (node server/proxy.mjs) and set Proxy URL in Settings.";
  throw new Error(lastErr instanceof Error ? `${lastErr.message}. ${hint}` : hint);
}