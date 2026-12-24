import type { Provider, GenerateRequest, GenerateResult, ProviderContext } from "../types";
import { pfetch } from "../lib/proxy";

const API = "https://api.replicate.com/v1";

const DEFAULTS: Record<string, string> = {
  text2image: "black-forest-labs/flux-schnell",
  text2video: "minimax/video-01",
  image2video: "stability-ai/stable-video-diffusion",
};

export const replicate: Provider = {
  id: "replicate",
  name: "Replicate",
  needsApiKey: true,
  local: false,
  capabilities: ["text2image", "text2video", "image2video"],
  description: "Run open models (Flux, Wan, Minimax, SVD...) in the cloud. Needs a Replicate API token.",
  setupUrl: "https://replicate.com/account/api-tokens",
  setupHint: "Create a token at replicate.com → Account → API tokens.",
  async generate(req, ctx): Promise<GenerateResult> {
    if (!ctx.apiKey) throw new Error("Replicate API token missing");
    const model = (req.extra?.model as string) || DEFAULTS[req.mode];
    if (!model) throw new Error("No model selected");
    const input: Record<string, unknown> = { prompt: req.prompt };
    if (req.image) input.image = req.image;
    if (req.duration) input.duration = req.duration;
    if (req.width) input.width = req.width;
    if (req.height) input.height = req.height;
    const start = await pfetch(`${API}/models/${model}/predictions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${ctx.apiKey}`, Prefer: "wait" },
      body: JSON.stringify({ input }),
    });
    if (!start.ok) throw new Error(`Replicate ${start.status}: ${await start.text()}`);
    let pred = await start.json();
    const getUrl = pred?.urls?.get;
    if (!getUrl) throw new Error("No poll URL");
    for (let i = 0; i < 300 && pred.status !== "succeeded" && pred.status !== "failed" && pred.status !== "canceled"; i++) {
      await new Promise((r) => setTimeout(r, 3000));
      const r = await pfetch(getUrl, { headers: { Authorization: `Bearer ${ctx.apiKey}` } });
      if (!r.ok) throw new Error(`Replicate poll ${r.status}`);
      pred = await r.json();
    }
    if (pred.status !== "succeeded") throw new Error(`Replicate failed: ${pred.error || pred.status}`);
    const out = Array.isArray(pred.output) ? pred.output[0] : pred.output;
    if (!out) throw new Error("No output");
    const isVideo = req.mode !== "text2image";
    return {
      type: isVideo ? "video" : "image",
      url: out,
      mimeType: isVideo ? "video/mp4" : "image/png",
      provider: "replicate",
      meta: { model },
    };
  },
};
