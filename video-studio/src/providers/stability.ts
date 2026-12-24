import type { Provider, GenerateRequest, GenerateResult, ProviderContext } from "../types";
import { pfetch } from "../lib/proxy";
import { dataUrlToBlob } from "../lib/utils";

const API = "https://api.stability.ai/v2beta";

export const stability: Provider = {
  id: "stability",
  name: "Stability AI",
  needsApiKey: true,
  local: false,
  capabilities: ["text2image", "image2video"],
  description: "Stable Diffusion 3 (images) and Stable Video Diffusion (image-to-video). Needs a Stability API key.",
  setupUrl: "https://platform.stability.ai/account/keys",
  setupHint: "Create a key at platform.stability.ai → API keys.",
  async generate(req, ctx): Promise<GenerateResult> {
    if (!ctx.apiKey) throw new Error("Stability API key missing");
    if (req.mode === "text2image") {
      const fd = new FormData();
      fd.append("prompt", req.prompt);
      fd.append("output_format", "png");
      const r = await pfetch(`${API}/stable-image/generate/sd3`, {
        method: "POST",
        headers: { Authorization: `Bearer ${ctx.apiKey}`, Accept: "image/*" },
        body: fd,
      });
      if (!r.ok) throw new Error(`Stability ${r.status}: ${await r.text()}`);
      const blob = await r.blob();
      const url = URL.createObjectURL(blob);
      return { type: "image", url, mimeType: blob.type || "image/png", provider: "stability" };
    }
    if (req.mode === "image2video") {
      if (!req.image) throw new Error("Source image required");
      const fd = new FormData();
      fd.append("image", dataUrlToBlob(req.image), "image.png");
      fd.append("seed", String(req.seed ?? 0));
      fd.append("cfg_scale", "1.8");
      fd.append("motion_bucket_id", "127");
      const start = await pfetch(`${API}/image-to-video`, {
        method: "POST",
        headers: { Authorization: `Bearer ${ctx.apiKey}`, Accept: "application/json" },
        body: fd,
      });
      if (!start.ok) throw new Error(`Stability ${start.status}: ${await start.text()}`);
      const { id } = await start.json();
      if (!id) throw new Error("No generation id");
      // poll
      for (let i = 0; i < 120; i++) {
        await new Promise((r) => setTimeout(r, 5000));
        const res = await pfetch(`${API}/image-to-video/result/${id}`, {
          headers: { Authorization: `Bearer ${ctx.apiKey}`, Accept: "video/*" },
        });
        if (res.status === 202) continue;
        if (!res.ok) throw new Error(`Stability result ${res.status}: ${await res.text()}`);
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        return { type: "video", url, mimeType: blob.type || "video/mp4", provider: "stability" };
      }
      throw new Error("Timed out waiting for video");
    }
    throw new Error("Stability provider: text-to-video not supported (use image-to-video).");
  },
};
