import type { Provider, GenerateRequest, GenerateResult, ProviderContext } from "../types";
import { pfetch } from "../lib/proxy";

const DEFAULTS: Record<string, string> = {
  text2image: "stabilityai/stable-diffusion-xl-base-1.0",
  text2video: "damo-vilab/text-to-video-ms-1.7b",
  image2video: "stabilityai/stable-video-diffusion-img2vid-xt",
};

export const huggingface: Provider = {
  id: "huggingface",
  name: "Hugging Face (Inference)",
  needsApiKey: false,
  local: false,
  capabilities: ["text2image", "text2video", "image2video"],
  description: "Free-tier inference API. Token optional but recommended for higher limits.",
  setupUrl: "https://huggingface.co/settings/tokens",
  setupHint: "Optional token at huggingface.co → Settings → Access Tokens.",
  async generate(req, ctx): Promise<GenerateResult> {
    const model = (req.extra?.model as string) || DEFAULTS[req.mode];
    if (!model) throw new Error("No model selected");
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (ctx.apiKey) headers.Authorization = `Bearer ${ctx.apiKey}`;

    let body: unknown;
    if (req.mode === "text2image") body = { inputs: req.prompt };
    else if (req.mode === "text2video") body = { inputs: req.prompt };
    else {
      if (!req.image) throw new Error("Source image required");
      // HF expects base64 image for img2vid
      body = { inputs: req.image.split(",")[1] || req.image };
    }

    const r = await pfetch(`https://api-inference.huggingface.co/models/${model}`, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    });
    if (!r.ok) {
      const t = await r.text();
      throw new Error(`HuggingFace ${r.status}: ${t.slice(0, 300)}`);
    }
    const ct = r.headers.get("content-type") || "";
    if (ct.startsWith("image/") || ct.startsWith("video/")) {
      const blob = await r.blob();
      const url = URL.createObjectURL(blob);
      const isVideo = ct.startsWith("video/");
      return { type: isVideo ? "video" : "image", url, mimeType: ct, provider: "huggingface", meta: { model } };
    }
    // maybe JSON with url
    const j = await r.json().catch(() => null);
    const url = j?.[0]?.url || j?.url;
    if (url) {
      const isVideo = req.mode !== "text2image";
      return { type: isVideo ? "video" : "image", url, mimeType: isVideo ? "video/mp4" : "image/png", provider: "huggingface", meta: { model } };
    }
    throw new Error("Unexpected response from Hugging Face");
  },
};
