import type { Provider } from "../types";
import { ok, poll } from "../lib/http";
import { motionVideo } from "../lib/motion";

const loadImage = (url: string) =>
  new Promise<void>((res, rej) => {
    const img = new Image();
    img.onload = () => res();
    img.onerror = () => rej(new Error("The free service refused or failed (it is rate limited). Try AI Horde, or wait and retry."));
    img.src = url;
  });

export const pollinations: Provider = {
  id: "pollinations",
  name: "Pollinations (free, no key)",
  modes: ["text2image"],
  needsApiKey: false,
  description: "Public free endpoint. Fast, but strictly rate limited and may add a watermark.",
  setupUrl: "https://pollinations.ai/",
  async generate(req) {
    const seed = Math.floor(Math.random() * 1e9);
    const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(req.prompt)}?width=${req.width}&height=${req.height}&seed=${seed}`;
    await loadImage(url);
    return { type: "image", url };
  },
};

const HORDE = "https://aihorde.net/api/v2";

export const horde: Provider = {
  id: "horde",
  name: "AI Horde (free, no key)",
  modes: ["text2image"],
  needsApiKey: false,
  description: "Volunteer GPUs. Free and anonymous; can wait several minutes in a queue.",
  setupUrl: "https://aihorde.net/",
  async generate(req, s) {
    const headers = { "Content-Type": "application/json", apikey: "0000000000" };
    // Anonymous requests are limited to small sizes in steps of 64.
    const fit = (v: number) => Math.min(576, Math.max(256, Math.round(v / 64) * 64));
    const start = await ok(
      await fetch(`${HORDE}/generate/async`, {
        method: "POST",
        headers,
        body: JSON.stringify({ prompt: req.prompt, params: { width: fit(req.width), height: fit(req.height), steps: 20 }, nsfw: false, censor_nsfw: true }),
      }),
      "AI Horde",
    );
    const { id } = await start.json();
    return poll(
      async () => {
        const check = await (await ok(await fetch(`${HORDE}/generate/check/${id}`), "AI Horde")).json();
        if (check.faulted || check.is_possible === false) throw new Error("No volunteer worker can do this request right now.");
        if (!check.done) {
          s.status(`In the free queue: position ${check.queue_position ?? "?"}, about ${check.wait_time ?? "?"} s`);
          return null;
        }
        const done = await (await ok(await fetch(`${HORDE}/generate/status/${id}`), "AI Horde")).json();
        const img: string | undefined = done.generations?.[0]?.img;
        if (!img) throw new Error("AI Horde returned no image.");
        return { type: "image" as const, url: img.startsWith("http") ? img : `data:image/webp;base64,${img}` };
      },
      3000,
      10 * 60_000,
    );
  },
};

export const motion: Provider = {
  id: "motion",
  name: "Photo motion (free, in your browser)",
  modes: ["image2video"],
  needsApiKey: false,
  description: "Zoom and pan over your picture, recorded on your device. Not AI video. Words like “zoom out” or “pan left” change the move.",
  async generate(req) {
    if (!req.image) throw new Error("Choose a source image first.");
    const url = await motionVideo(req.image, req.width, req.height, req.duration, req.prompt);
    return { type: "video", url, note: "Camera motion only, made in your browser." };
  },
};
