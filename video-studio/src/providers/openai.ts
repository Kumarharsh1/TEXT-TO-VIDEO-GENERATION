import type { Provider, GenerateRequest, GenerateResult, ProviderContext } from "../types";
import { pfetch } from "../lib/proxy";

const API = "https://api.openai.com/v1";

export const openai: Provider = {
  id: "openai",
  name: "OpenAI (DALL·E 3)",
  needsApiKey: true,
  local: false,
  capabilities: ["text2image"],
  description: "Cloud image generation with DALL·E 3. Needs an OpenAI API key.",
  setupUrl: "https://platform.openai.com/api-keys",
  setupHint: "Create a key at platform.openai.com → API keys.",
  async generate(req, ctx): Promise<GenerateResult> {
    if (!ctx.apiKey) throw new Error("OpenAI API key missing");
    if (req.mode !== "text2image") {
      throw new Error("OpenAI provider here supports text-to-image only. Use Replicate/Fal for video.");
    }
    const size = req.width && req.height ? `${req.width}x${req.height}` : "1024x1024";
    const r = await pfetch(`${API}/images/generations`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${ctx.apiKey}` },
      body: JSON.stringify({
        model: "dall-e-3",
        prompt: req.prompt,
        n: 1,
        size,
        response_format: "b64_json",
      }),
    });
    if (!r.ok) throw new Error(`OpenAI ${r.status}: ${await r.text()}`);
    const j = await r.json();
    const b64 = j?.data?.[0]?.b64_json;
    if (!b64) throw new Error("No image returned");
    return { type: "image", url: `data:image/png;base64,${b64}`, mimeType: "image/png", provider: "openai" };
  },
};
