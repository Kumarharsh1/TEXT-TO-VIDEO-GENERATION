export function getProxyUrl(): string {
  try {
    const saved = localStorage.getItem("vs_proxy_url");
    if (saved) return saved;
  } catch {
    // ignore
  }
  // In dev, Vite provides a built-in proxy at /proxy (no CORS).
  if (import.meta.env.DEV) return "/proxy";
  return "";
}

export function setProxyUrl(url: string) {
  try { localStorage.setItem("vs_proxy_url", url); } catch { /* ignore */ }
}

export function pfetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const proxy = getProxyUrl();
  if (proxy && typeof input === "string") {
    const target = encodeURIComponent(input);
    const base = proxy.replace(/\/+$/, "");
    return fetch(`${base}?url=${target}`, init);
  }
  return fetch(input, init);
}