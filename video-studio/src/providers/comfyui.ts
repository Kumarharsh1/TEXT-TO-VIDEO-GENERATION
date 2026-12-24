import type { Provider, GenerateRequest, GenerateResult, ProviderContext } from "../types";
import { pfetch } from "../lib/proxy";

function defaultImageWorkflow(prompt: string, seed: number) {
  return {
    "3": { class_type: "KSampler", inputs: { seed, steps: 20, cfg: 7, sampler_name: "euler", scheduler: "normal", denoise: 1, model: ["4", 0], positive: ["6", 0], negative: ["7", 0], latent_image: ["5", 0] } },
    "4": { class_type: "CheckpointLoaderSimple", inputs: { ckpt_name: "v1-5-pruned-emaonly.safetensors" } },
    "5": { class_type: "EmptyLatentImage", inputs: { width: 512, height: 512, batch_size: 1 } },
    "6": { class_type: "CLIPTextEncode", inputs: { text: prompt, clip: ["4", 1] } },
    "7": { class_type: "CLIPTextEncode", inputs: { text: "bad quality", clip: ["4", 1] } },
    "8": { class_type: "VAEDecode", inputs: { samples: ["3", 0], vae: ["4", 2] } },
    "9": { class_type: "SaveImage", inputs: { filename_prefix: "vs", images: ["8", 0] } },
  };
}

export const comfyui: Provider = {
  id: "comfyui",
  name: "ComfyUI (local)",
  needsApiKey: false,
  local: true,
  capabilities: ["text2image", "text2video", "image2video"],
  description: "Local generation via a running ComfyUI server. No API key. Supports any installed model/workflow.",
  setupUrl: "https://github.com/comfyanonymous/ComfyUI",
  setupHint: "Install ComfyUI, start it (default port 8188), then set the endpoint in Settings.",
  async generate(req, ctx): Promise<GenerateResult> {
    const endpoint = (ctx.endpoint || "http://127.0.0.1:8188").replace(/\/$/, "");
    let workflow: any;
    if (ctx.workflow) {
      try { workflow = JSON.parse(ctx.workflow); } catch { throw new Error("Invalid workflow JSON in settings"); }
    } else if (req.mode === "text2image") {
      workflow = defaultImageWorkflow(req.prompt, req.seed ?? Math.floor(Math.random() * 1e9));
    } else {
      throw new Error("For video/image-to-video with ComfyUI, paste a workflow JSON in Settings (e.g. from ComfyUI-Wan2.2).");
    }
    // inject prompt if a node 6 exists
    if (workflow?.["6"]?.inputs?.text !== undefined) workflow["6"].inputs.text = req.prompt;

    const submit = await pfetch(`${endpoint}/prompt`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt: workflow }),
    });
    if (!submit.ok) throw new Error(`ComfyUI submit ${submit.status}: ${await submit.text()}`);
    const { prompt_id } = await submit.json();
    if (!prompt_id) throw new Error("No prompt_id");

    for (let i = 0; i < 600; i++) {
      await new Promise((r) => setTimeout(r, 2000));
      const h = await pfetch(`${endpoint}/history/${prompt_id}`);
      if (!h.ok) continue;
      const hist = await h.json();
      const entry = hist?.[prompt_id];
      if (!entry?.outputs) continue;
      // find first output file
      let file: { filename: string; subfolder?: string; type?: string } | null = null;
      let isVideo = false;
      for (const nodeOut of Object.values(entry.outputs) as any[]) {
        for (const key of ["images", "gifs", "videos"]) {
          const arr = nodeOut?.[key];
          if (Array.isArray(arr) && arr.length) {
            file = arr[0];
            if (key !== "images") isVideo = true;
            break;
          }
        }
        if (file) break;
      }
      if (!file) continue;
      const params = new URLSearchParams({ filename: file.filename, subfolder: file.subfolder || "", type: file.type || "output" });
      const r = await pfetch(`${endpoint}/view?${params}`);
      if (!r.ok) throw new Error(`ComfyUI view ${r.status}`);
      const blob = await r.blob();
      const url = URL.createObjectURL(blob);
      const video = isVideo || req.mode !== "text2image";
      return { type: video ? "video" : "image", url, mimeType: blob.type || (video ? "video/mp4" : "image/png"), provider: "comfyui" };
    }
    throw new Error("Timed out waiting for ComfyUI");
  },
};
