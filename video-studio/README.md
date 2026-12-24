# Video Studio

A small web app for generating images and videos from text or images. It supports both **cloud providers (API key)** and **local models (no API key)**.

## Run

```bash
cd video-studio
bun install
bun run dev
```

Open http://localhost:5173

## Providers

Cloud (needs API key): OpenAI (DALL·E 3), Stability AI, Replicate, Fal.ai, Runway, Hugging Face (token optional).

No API key: Pollinations (free images), ComfyUI (local), custom local HTTP endpoint.

## Modes

- Text → Image
- Text → Video
- Image → Video

## Local (no API key) setup

See the in-app "Local setup" tab. It lists Wan 2.2, LTX Desktop, CogVideoX, and ComfyUI + Wan 2.2 with links and GPU guidance.

For ComfyUI: install and run ComfyUI, then set the endpoint (default http://127.0.0.1:8188) in Settings and paste a workflow JSON for video generation.
