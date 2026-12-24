import type { Provider, GenerateRequest } from "../types";
import { ok, poll, dataUrlToBlob } from "../lib/http";
import { GAME_SYSTEM, extractHtml } from "../lib/game";

const base = (url: string) => url.replace(/\/+$/, "");

/** Replace {{prompt}} and {{image}} in every string of a ComfyUI workflow. */
export function fill(node: unknown, values: Record<string, string>): unknown {
  if (typeof node === "string") return node.replace(/\{\{(prompt|image)\}\}/g, (all, k) => values[k] ?? all);
  if (Array.isArray(node)) return node.map((v) => fill(v, values));
  if (node && typeof node === "object") return Object.fromEntries(Object.entries(node).map(([k, v]) => [k, fill(v, values)]));
  return node;
}

function imageWorkflow(req: GenerateRequest, checkpoint: string) {
  return {
    "3": { class_type: "KSampler", inputs: { seed: Math.floor(Math.random() * 1e9), steps: 20, cfg: 7, sampler_name: "euler", scheduler: "normal", denoise: 1, model: ["4", 0], positive: ["6", 0], negative: ["7", 0], latent_image: ["5", 0] } },
    "4": { class_type: "CheckpointLoaderSimple", inputs: { ckpt_name: checkpoint } },
    "5": { class_type: "EmptyLatentImage", inputs: { width: req.width, height: req.height, batch_size: 1 } },
    "6": { class_type: "CLIPTextEncode", inputs: { text: req.prompt, clip: ["4", 1] } },
    "7": { class_type: "CLIPTextEncode", inputs: { text: "blurry, low quality", clip: ["4", 1] } },
    "8": { class_type: "VAEDecode", inputs: { samples: ["3", 0], vae: ["4", 2] } },
    "9": { class_type: "SaveImage", inputs: { filename_prefix: "studio", images: ["8", 0] } },
  };
}

export const comfyui: Provider = {
  id: "comfyui",
  name: "ComfyUI on my computer (no key)",
  modes: ["text2image", "text2video", "image2video"],
  needsApiKey: false,
  endpoint: "http://127.0.0.1:8188",
  models: { text2image: "v1-5-pruned-emaonly.safetensors" },
  description: "Real local AI (for example Wan 2.2). Needs a suitable GPU. Video needs your own workflow in API format.",
  setupUrl: "https://github.com/comfyanonymous/ComfyUI",
  async generate(req, s) {
    const url = base(s.endpoint);
    let image = "";
    if (req.image) {
      const form = new FormData();
      form.append("image", await dataUrlToBlob(req.image), "studio-input.png");
      const up = await ok(await fetch(`${url}/upload/image`, { method: "POST", body: form }), "ComfyUI");
      image = (await up.json()).name;
    }
    let workflow: unknown;
    if (s.workflow.trim()) {
      try {
        workflow = fill(JSON.parse(s.workflow), { prompt: req.prompt, image });
      } catch {
        throw new Error("The workflow is not valid JSON.");
      }
    } else if (req.mode === "text2image") {
      workflow = imageWorkflow(req, s.model);
    } else {
      throw new Error("Paste a video workflow (API format) with {{prompt}} and, for image to video, {{image}}.");
    }
    const submit = await ok(
      await fetch(`${url}/prompt`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ prompt: workflow }) }),
      "ComfyUI",
    );
    const { prompt_id } = await submit.json();
    return poll(
      async () => {
        const entry = (await (await ok(await fetch(`${url}/history/${prompt_id}`), "ComfyUI")).json())[prompt_id];
        if (!entry) return null;
        if (entry.status?.status_str === "error") throw new Error("ComfyUI reported an error. Look at its terminal window.");
        for (const out of Object.values<any>(entry.outputs ?? {})) {
          const file = (out.videos ?? out.gifs ?? out.images)?.[0];
          if (!file) continue;
          const query = new URLSearchParams({ filename: file.filename, subfolder: file.subfolder || "", type: file.type || "output" });
          const blob = await (await ok(await fetch(`${url}/view?${query}`), "ComfyUI")).blob();
          const video = /\.(mp4|webm|mov)$/i.test(file.filename);
          return { type: video ? ("video" as const) : ("image" as const), url: URL.createObjectURL(blob) };
        }
        return null;
      },
      2000,
      30 * 60_000,
    );
  },
};

export const ollama: Provider = {
  id: "ollama",
  name: "Ollama on my computer (no key)",
  modes: ["text2game"],
  needsApiKey: false,
  endpoint: "http://127.0.0.1:11434",
  models: { text2game: "qwen2.5-coder" },
  description: "A local language model writes the game. Start Ollama and allow this site with OLLAMA_ORIGINS.",
  setupUrl: "https://ollama.com/",
  async generate(req, s) {
    const r = await ok(
      await fetch(`${base(s.endpoint)}/api/chat`, {
        method: "POST",
        body: JSON.stringify({ model: s.model, stream: false, messages: [{ role: "system", content: GAME_SYSTEM }, { role: "user", content: req.prompt }] }),
      }),
      "Ollama",
    );
    return { type: "game", url: extractHtml((await r.json()).message?.content ?? "") };
  },
};
