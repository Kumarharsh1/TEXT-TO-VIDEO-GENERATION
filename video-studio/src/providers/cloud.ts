import type { Provider, GenerateRequest, GenerateResult, Settings } from "../types";
import { ok, poll, viaProxy, blobToDataUrl } from "../lib/http";
import { GAME_SYSTEM, extractHtml } from "../lib/game";

const json = (key: string, extra: Record<string, string> = {}) => ({ "Content-Type": "application/json", Authorization: key, ...extra });
const image = (url: string): GenerateResult => ({ type: "image", url });
const video = (url: string): GenerateResult => ({ type: "video", url });
const output = (req: GenerateRequest, url: string | undefined, who: string) => {
  if (!url) throw new Error(`${who} returned no output.`);
  return req.mode === "text2image" ? image(url) : video(url);
};
const orientation = (req: GenerateRequest) => (req.width >= req.height ? "landscape" : "portrait");

async function gemini(s: Settings, body: unknown) {
  const r = await ok(
    await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(s.model)}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": s.apiKey },
      body: JSON.stringify(body),
    }),
    "Gemini",
  );
  return (await r.json()).candidates?.[0]?.content?.parts ?? [];
}

export const geminiImage: Provider = {
  id: "gemini",
  name: "Google Gemini",
  modes: ["text2image", "text2game"],
  needsApiKey: true,
  keyGroup: "gemini",
  models: { text2image: "gemini-nano-banana-3", text2game: "gemini-3.5-flash-lite" },
  description: "Images and games with a Google AI Studio key.",
  setupUrl: "https://aistudio.google.com/apikey",
  async generate(req, s) {
    if (req.mode === "text2game") {
      const parts = await gemini(s, { systemInstruction: { parts: [{ text: GAME_SYSTEM }] }, contents: [{ parts: [{ text: req.prompt }] }] });
      return { type: "game", url: extractHtml(parts.map((p: any) => p.text ?? "").join("")) };
    }
    const parts = await gemini(s, { contents: [{ parts: [{ text: req.prompt }] }], generationConfig: { responseModalities: ["IMAGE"] } });
    const data = parts.find((p: any) => p.inlineData)?.inlineData;
    if (!data) throw new Error("Gemini returned no image. It may have refused the prompt.");
    return image(`data:${data.mimeType};base64,${data.data}`);
  },
};

export const openai: Provider = {
  id: "openai",
  name: "OpenAI",
  modes: ["text2image", "text2game"],
  needsApiKey: true,
  models: { text2image: "gpt-image-2", text2game: "gpt-6.1-terra" },
  description: "Images and games. OpenAI has closed its video API, so no video here.",
  setupUrl: "https://platform.openai.com/api-keys",
  async generate(req, s) {
    const headers = json(`Bearer ${s.apiKey}`);
    if (req.mode === "text2game") {
      const r = await ok(
        await viaProxy("https://api.openai.com/v1/chat/completions", {
          method: "POST",
          headers,
          body: JSON.stringify({ model: s.model, messages: [{ role: "system", content: GAME_SYSTEM }, { role: "user", content: req.prompt }] }),
        }),
        "OpenAI",
      );
      return { type: "game", url: extractHtml((await r.json()).choices?.[0]?.message?.content ?? "") };
    }
    const size = req.width === req.height ? "1024x1024" : orientation(req) === "landscape" ? "1536x1024" : "1024x1536";
    const r = await ok(
      await viaProxy("https://api.openai.com/v1/images/generations", { method: "POST", headers, body: JSON.stringify({ model: s.model, prompt: req.prompt, size }) }),
      "OpenAI",
    );
    const b64 = (await r.json()).data?.[0]?.b64_json;
    return output(req, b64 && `data:image/png;base64,${b64}`, "OpenAI");
  },
};

export const stability: Provider = {
  id: "stability",
  name: "Stability AI",
  modes: ["text2image"],
  needsApiKey: true,
  description: "Stable Image Core. Stability has retired its video API.",
  setupUrl: "https://platform.stability.ai/account/keys",
  async generate(req, s) {
    const form = new FormData();
    form.append("prompt", req.prompt);
    form.append("output_format", "png");
    form.append("aspect_ratio", req.width === req.height ? "1:1" : orientation(req) === "landscape" ? "16:9" : "9:16");
    const r = await ok(
      await viaProxy("https://api.stability.ai/v2beta/stable-image/generate/core", { method: "POST", headers: { Authorization: `Bearer ${s.apiKey}`, Accept: "image/*" }, body: form }),
      "Stability",
    );
    return image(await blobToDataUrl(await r.blob()));
  },
};

export const fal: Provider = {
  id: "fal",
  name: "fal.ai",
  modes: ["text2image", "text2video", "image2video"],
  needsApiKey: true,
  models: {
    text2image: "fal-ai/flux/schnell",
    text2video: "fal-ai/wan/v2.2-5b/text-to-video",
    image2video: "fal-ai/wan/v2.2-5b/image-to-video",
  },
  description: "Flux for images, Wan 2.2 for video.",
  setupUrl: "https://fal.ai/dashboard/keys",
  async generate(req, s) {
    const headers = json(`Key ${s.apiKey}`);
    const input: Record<string, unknown> = { prompt: req.prompt };
    if (req.mode === "text2image") input.image_size = { width: req.width, height: req.height };
    if (req.mode === "text2video") input.aspect_ratio = orientation(req) === "landscape" ? "16:9" : "9:16";
    if (req.image) input.image_url = req.image;
    const submit = await ok(await viaProxy(`https://queue.fal.run/${s.model}`, { method: "POST", headers, body: JSON.stringify(input) }), "fal.ai");
    // fal tells us where to poll; model sub-paths are not part of these URLs.
    const job = await submit.json();
    await poll(
      async () => {
        const st = await (await ok(await viaProxy(job.status_url, { headers }), "fal.ai")).json();
        s.status(`fal.ai: ${st.status}`);
        return st.status === "COMPLETED" ? true : null;
      },
      3000,
      15 * 60_000,
    );
    const j = await (await ok(await viaProxy(job.response_url, { headers }), "fal.ai")).json();
    return output(req, j.images?.[0]?.url ?? j.video?.url, "fal.ai");
  },
};

export const replicate: Provider = {
  id: "replicate",
  name: "Replicate",
  modes: ["text2image", "text2video", "image2video"],
  needsApiKey: true,
  models: {
    text2image: "black-forest-labs/flux-schnell",
    text2video: "wan-video/wan-2.2-t2v-fast",
    image2video: "wan-video/wan-2.2-i2v-fast",
  },
  description: "Open models in the cloud, including Wan 2.2.",
  setupUrl: "https://replicate.com/account/api-tokens",
  async generate(req, s) {
    const headers = json(`Bearer ${s.apiKey}`);
    const input: Record<string, unknown> = { prompt: req.prompt };
    if (req.image) input.image = req.image;
    if (req.mode !== "image2video") input.aspect_ratio = req.width === req.height && req.mode === "text2image" ? "1:1" : orientation(req) === "landscape" ? "16:9" : "9:16";
    const start = await ok(await viaProxy(`https://api.replicate.com/v1/models/${s.model}/predictions`, { method: "POST", headers, body: JSON.stringify({ input }) }), "Replicate");
    let job = await start.json();
    if (job.status !== "succeeded") {
      job = await poll(
        async () => {
          const p = await (await ok(await viaProxy(job.urls.get, { headers }), "Replicate")).json();
          if (p.status === "failed" || p.status === "canceled") throw new Error(`Replicate: ${p.error || p.status}`);
          s.status(`Replicate: ${p.status}`);
          return p.status === "succeeded" ? p : null;
        },
        3000,
        15 * 60_000,
      );
    }
    return output(req, Array.isArray(job.output) ? job.output[0] : job.output, "Replicate");
  },
};

export const runway: Provider = {
  id: "runway",
  name: "Runway",
  modes: ["text2video", "image2video"],
  needsApiKey: true,
  models: { text2video: "gen4.5", image2video: "gen4.5" },
  description: "Runway Gen-4.5 video.",
  setupUrl: "https://dev.runwayml.com/",
  async generate(req, s) {
    const headers = json(`Bearer ${s.apiKey}`, { "X-Runway-Version": "2024-11-06" });
    const body: Record<string, unknown> = {
      model: s.model,
      promptText: req.prompt,
      ratio: orientation(req) === "landscape" ? "1280:720" : "720:1280",
      duration: Math.min(10, Math.max(2, Math.round(req.duration))),
    };
    if (req.image) body.promptImage = req.image;
    const path = req.mode === "image2video" ? "image_to_video" : "text_to_video";
    const { id } = await (await ok(await viaProxy(`https://api.dev.runwayml.com/v1/${path}`, { method: "POST", headers, body: JSON.stringify(body) }), "Runway")).json();
    return poll(
      async () => {
        const t = await (await ok(await viaProxy(`https://api.dev.runwayml.com/v1/tasks/${id}`, { headers }), "Runway")).json();
        if (t.status === "FAILED" || t.status === "CANCELLED") throw new Error(`Runway: ${t.failure || t.status}`);
        s.status(`Runway: ${t.status}`);
        return t.status === "SUCCEEDED" ? video(t.output[0]) : null;
      },
      5000,
      15 * 60_000,
    );
  },
};

