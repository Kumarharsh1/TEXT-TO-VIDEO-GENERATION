import type { Provider, GenerateRequest, GenerateResult, ProviderContext } from "../types";
import { pfetch } from "../lib/proxy";

export const pollinations: Provider = {
  id: "pollinations",
  name: "Pollinations (free, no key)",
  needsApiKey: false,
  local: false,
  capabilities: ["text2image"],
  description: "Free image generation, no API key required. Great for quick tests.",
  setupUrl: "https://pollinations.ai/",
  setupHint: "No setup needed. Just generate.",
  async generate(req, ctx): Promise<GenerateResult> {
    if (req.mode !== "text2image") throw new Error("Pollinations here supports text-to-image only.");
    const w = req.width || 512;
    const h = req.height || 512;
    const seed = req.seed ?? Math.floor(Math.random() * 1e9);
    const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(req.prompt)}?width=${w}&height=${h}&seed=${seed}&nologo=true`;
    // verify it loads
    const r = await pfetch(url);
    if (!r.ok) throw new Error(`Pollinations ${r.status}`);
    const blob = await r.blob();
    const obj = URL.createObjectURL(blob);
    return { type: "image", url: obj, mimeType: blob.type || "image/png", provider: "pollinations" };
  },
};
