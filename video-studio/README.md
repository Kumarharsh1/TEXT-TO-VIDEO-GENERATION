# Video Studio

A small web app for generating images and videos from text or images. It supports both **cloud providers (API key)** and **local models (no API key)**.

## Run

```bash
cd video-studio
bun install
bun run dev
```

Open http://localhost:3006 (dev server uses port 3006 by default in this repo).

## Why "Failed to fetch"?

Cloud providers (Replicate, Fal, Runway, etc.) block direct browser requests (CORS). This app now routes calls through a proxy:

- In dev (`bun run dev`), a proxy is built into the Vite dev server at `/proxy`. No extra step needed.
- In production, run the included proxy server: `node server/proxy.mjs` (default port 3007), then set "Proxy URL" in Settings to `http://127.0.0.1:3007`.

Pollinations (free images) and local endpoints work without a proxy.

## Providers

Cloud (needs API key): OpenAI (DALL·E 3), Stability AI, Replicate, Fal.ai, Runway, Hugging Face (token optional).

No API key: Pollinations (free images), ComfyUI (local), custom local HTTP endpoint.

## Modes

- Text → Image
- Text → Video
- Image → Video

Note: "Text to game" is the core feature of ohmygame itself (run the main ohmygame app with `bun run dev` at the repo root). This Video Studio app only generates images and videos.

## Local (no API key) setup

See the in-app "Local setup" tab. It lists Wan 2.2, LTX Desktop, CogVideoX, and ComfyUI + Wan 2.2 with links and GPU guidance.

For ComfyUI: install and run ComfyUI, then set the endpoint (default http://127.0.0.1:8188) in Settings and paste a workflow JSON for video generation.