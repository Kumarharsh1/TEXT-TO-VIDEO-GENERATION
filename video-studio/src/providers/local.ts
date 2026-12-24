import type { Provider, GenerateRequest, GenerateResult, ProviderContext } from "../types";
import { pfetch } from "../lib/proxy";

export const localEndpoint: Provider = {
  id: "local",
  name: "Local HTTP endpoint (custom)",
  needsApiKey: false,
  local: true,
  capabilities: ["text2image", "text2video", "image2video"],
  description: "Connect to any local server (Automatic1111, Forge, a custom FastAPI wrapper, etc.) via its base URL.",
  setupHint: "Start your local server, then set its base URL in Settings.",
  async generate(req, ctx): Promise<GenerateResult> {
    const endpoint = (ctx.endpoint || "http://127.0.0.1:7860").replace(/\/$/, "");
    const r = await pfetch(`${endpoint}/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: req.mode,
        prompt: req.prompt,
        image: req.image,
        width: req.width,
        height: req.height,
        duration: req.duration,
        fps: req.fps,
      }),
    });
    if (!r.ok) {
      // try Automatic1111-style txt2img fallback
      if (req.mode === "text2image") {
        const r2 = await pfetch(`${endpoint}/sdapi/v1/txt2img`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ prompt: req.prompt, width: req.width || 512, height: req.height || 512, steps: 20 }),
        });
        if (r2.ok) {
          const j = await r2.json();
          const b64 = j?.images?.[0];
          if (b64) return { type: "image", url: `data:image/png;base64,${b64}`, mimeType: "image/png", provider: "local" };
        }
      }
      throw new Error(`Local endpoint ${r.status}: ${await r.text()}`);
    }
    const j = await r.json();
    let url: string | undefined = j?.url || j?.output || j?.result;
    if (!url && j?.images?.[0]) {
      const b64 = j.images[0];
      url = b64.startsWith("data:") ? b64 : `data:image/png;base64,${b64}`;
    }
    if (!url && j?.video) {
      const b64 = j.video;
      url = b64.startsWith("data:") ? b64 : `data:video/mp4;base64,${b64}`;
    }
    if (!url) throw new Error("Local endpoint returned no url/image");
    const isVideo = req.mode !== "text2image";
    return { type: isVideo ? "video" : "image", url, mimeType: isVideo ? "video/mp4" : "image/png", provider: "local" };
  },
};
