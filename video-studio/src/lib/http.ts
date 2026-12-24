/** Call a provider through this app's proxy (their APIs refuse direct browser calls). */
export const viaProxy = (url: string, init?: RequestInit) => fetch(`/proxy?url=${encodeURIComponent(url)}`, init);

export async function ok(r: Response, who: string): Promise<Response> {
  if (r.ok) return r;
  const text = (await r.text()).slice(0, 300);
  const hint = r.status === 401 || r.status === 403 ? " Check your API key." : r.status === 429 ? " Rate limit or quota reached." : "";
  throw new Error(`${who} error ${r.status}.${hint} ${text}`);
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Repeat `step` until it returns a value. */
export async function poll<T>(step: () => Promise<T | null>, everyMs: number, maxMs: number): Promise<T> {
  const end = Date.now() + maxMs;
  while (Date.now() < end) {
    await sleep(everyMs);
    const v = await step();
    if (v !== null) return v;
  }
  throw new Error("Timed out waiting for the result.");
}

export const blobToDataUrl = (blob: Blob) =>
  new Promise<string>((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result as string);
    r.onerror = () => rej(new Error("Could not read the file."));
    r.readAsDataURL(blob);
  });

export const dataUrlToBlob = (url: string) => fetch(url).then((r) => r.blob());
