import type { Provider, GenerateRequest, GenerateResult, ProviderContext } from "../types";
import { pfetch } from "../lib/proxy";

const DEFAULTS: Record<string, string> = {
  text2image: "fal-ai/flux/schnell",
  text2video: "fal-ai/wan/v2.2-a14b/text-to-video",
  image2video: "fal-ai/wan/v2.2-a14b/image-to-video",
};

export const fal: Provider = {
  id: "fal",
  name: "Fal.ai",
  needsApiKey: true,
  local: false,
  capabilities: ["text2image", "text2video", "image2video"],
  description: "Fast inference for Flux and Wan models. Needs a Fal API key.",
  setupUrl: "https://fal.ai/dashboard/keys",
  setupHint: "Create a key at fal.ai → Dashboard → Keys.",
  async generate(req, ctx): Promise<GenerateResult> {
    if (!ctx.apiKey) throw new Error("Fal API key missing");
    const model = (req.extra?.model as string) || DEFAULTS[req.mode];
    if (!model) throw new Error("No model selected");
    const input: Record<string, unknown> = { prompt: req.prompt };
    if (req.image) input.image_url = req.image;
    if (req.width) input.image_size = { width: req.width, height: req.height };
    if (req.duration) input.duration = req.duration;

    const submit = await pfetch(`https://queue.fal.run/${model}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Key ${ctx.apiKey}` },
      body: JSON.stringify(input),
    });
    if (!submit.ok) throw new Error(`Fal submit ${submit.status}: ${await submit.text()}`);
    const { request_id } = await submit.json();
    if (!request_id) throw new Error("No request_id");

    for (let i = 0; i < 300; i++) {
      await new Promise((r) => setTimeout(r, 3000));
      const st = await pfetch(`https://queue.fal.run/${model}/requests/${request_id}/status`, {
        headers: { Authorization: `Key ${ctx.apiKey}` },
      });
      if (!st.ok) throw new Error(`Fal status ${st.status}`);
      const sj = await st.json();
      if (sj.status === "COMPLETED") break;
      if (sj.status === "FAILED") throw new Error(`Fal failed: ${sj.error || "unknown"}`);
    }

    const res = await pfetch(`https://queue.fal.run/${model}/requests/${request_id}`, {
      headers: { Authorization: `Key ${ctx.apiKey}` },
    });
    if (!res.ok) throw new Error(`Fal result ${res.status}: ${await res.text()}`);
    const j = await res.json();
    let url: string | undefined;
    if (j?.images?.[0]?.url) url = j.images[0].url;
    else if (j?.video?.url) url = j.video.url;
    else if (j?.output?.url) url = j.output.url;
    else if (typeof j?.output === "string") url = j.output;
    if (!url) throw new Error("No output URL");
    const isVideo = req.mode !== "text2image";
    return { type: isVideo ? "video" : "image", url, mimeType: isVideo ? "video/mp4" : "image/png", provider: "fal", meta: { model } };
  },
};
