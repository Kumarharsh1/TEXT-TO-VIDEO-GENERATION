import type { Provider, GenerateRequest, GenerateResult, ProviderContext } from "../types";
import { pfetch } from "../lib/proxy";

const API = "https://api.dev.runwayml.com/v1";

export const runway: Provider = {
  id: "runway",
  name: "Runway",
  needsApiKey: true,
  local: false,
  capabilities: ["text2video", "image2video"],
  description: "Runway Gen-3/Gen-4 video generation. Needs a Runway API key.",
  setupUrl: "https://dev.runwayml.com/",
  setupHint: "Create an API key at dev.runwayml.com.",
  async generate(req, ctx): Promise<GenerateResult> {
    if (!ctx.apiKey) throw new Error("Runway API key missing");
    const model = (req.extra?.model as string) || "gen3a_turbo";
    let endpoint = "/text_to_video";
    const body: Record<string, unknown> = { model, promptText: req.prompt };
    if (req.mode === "image2video") {
      endpoint = "/image_to_video";
      if (!req.image) throw new Error("Source image required");
      body.promptImage = req.image;
    }
    if (req.duration) body.duration = req.duration;
    if (req.width && req.height) body.ratio = `${req.width}:${req.height}`;

    const start = await pfetch(`${API}${endpoint}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${ctx.apiKey}`, "X-Runway-Version": "2024-11-06" },
      body: JSON.stringify(body),
    });
    if (!start.ok) throw new Error(`Runway ${start.status}: ${await start.text()}`);
    const { id } = await start.json();
    if (!id) throw new Error("No task id");

    for (let i = 0; i < 300; i++) {
      await new Promise((r) => setTimeout(r, 5000));
      const r = await pfetch(`${API}/tasks/${id}`, {
        headers: { Authorization: `Bearer ${ctx.apiKey}`, "X-Runway-Version": "2024-11-06" },
      });
      if (!r.ok) throw new Error(`Runway poll ${r.status}`);
      const j = await r.json();
      if (j.status === "SUCCEEDED") {
        const url = j.output?.[0] || j.output;
        if (!url) throw new Error("No output URL");
        return { type: "video", url, mimeType: "video/mp4", provider: "runway", meta: { model } };
      }
      if (j.status === "FAILED") throw new Error(`Runway failed: ${j.failure || "unknown"}`);
    }
    throw new Error("Timed out waiting for Runway");
  },
};
