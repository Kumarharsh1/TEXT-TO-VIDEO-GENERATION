# Text to Video Studio

**Live app:** https://text-to-video-studio-wlp3.onrender.com (free server, the first visit can take about a minute)

Make **images, videos and browser games** from a line of text or a picture, with free options or your own API key.

![Gameplay recorded from the app](docs/studio/game.gif)

*A game running inside the app (built-in template, no key).*

![The studio home screen](docs/studio/home.png)

## What you can make

| Mode | No API key | With your API key |
| --- | --- | --- |
| Text → Image | AI Horde, Pollinations, ComfyUI on your PC | Gemini, OpenAI, Stability AI, fal.ai, Replicate |
| Text → Video | ComfyUI on your PC (needs a GPU) | fal.ai, Replicate, Runway |
| Image → Video | Photo motion in the browser, ComfyUI | fal.ai, Replicate, Runway |
| Text → Game | Built-in mini games, Ollama on your PC | Gemini, OpenAI |

**Read before you try**

- There is no reliable free cloud service for AI video without a key. Free AI video means running a model on your own GPU.
- *Photo motion* only zooms and pans over your picture. It is not AI video.
- *Built-in mini games* are three ready-made games. The prompt picks the game, speed and colour.
- Free services can be slow, rate limited or unavailable. Paid providers charge your account.

![Choosing a video engine](docs/studio/video.png)

## Run it

Needs Node.js 20 or newer.

```bash
cd video-studio
npm install
npm run dev                  # http://localhost:3006
npm run build && npm start   # production
npm test                     # proxy safety test
```

## Free local AI with your own GPU

| Your GPU | Suggestion |
| --- | --- |
| NVIDIA, about 6 GB | [ComfyUI](https://github.com/comfyanonymous/ComfyUI) with a quantized [Wan 2.2 workflow](https://github.com/Cordux/ComfyUI-Wan2.2-workflow) |
| NVIDIA, 8–12 GB | An optimised [Wan 2.2](https://github.com/Wan-Video/Wan2.2) workflow |
| NVIDIA, 16 GB or more | [LTX Desktop](https://github.com/Lightricks/LTX-Desktop) (its own app) |
| No dedicated GPU | Use a cloud provider with a key |

[CogVideoX](https://github.com/zai-org/CogVideo) is another open model you can run from Python or through ComfyUI.

**Connect ComfyUI**

1. Start it with `python main.py --enable-cors-header "https://your-site-address"`.
2. In the app choose *ComfyUI on my computer*. The address is `http://127.0.0.1:8188`.
3. For video, export your workflow in **API format** and paste it. Put `{{prompt}}` where the prompt goes and `{{image}}` in the Load Image node.

**Connect Ollama:** set `OLLAMA_ORIGINS` to your site address, restart Ollama, and pick a coding model.

## How it works

```
Browser (React) ──► Gemini, AI Horde, Pollinations, ComfyUI, Ollama   (direct)
      │
      └──► this server /proxy ──► OpenAI, Stability, fal.ai, Replicate, Runway
```

- The server forwards only to those five provider hosts, so it cannot be used as an open relay.
- Keys are saved in your browser. For the proxied providers they pass through the server, which does not store or log them.
- Generated games run in a sandboxed frame without access to your keys.
- Model names change often, so every cloud engine has an editable **Model** box.

## What has been tested

Every mode and engine was clicked through in a real browser against **stand-in provider replies**. Built-in games ran for real. Calls to the paid providers have **not** been tried with real keys.

## The rest of this repository

The other folders are a copy of [OhMyGame](https://github.com/WhiteTowerAI/ohmygame), an open-source desktop studio where an AI agent builds games. It runs code on the computer it is installed on, so it is not part of the hosted web app. Its original guide is in [docs/upstream-README.md](docs/upstream-README.md).

## Credits and licence

Apache License 2.0, see [LICENSE](LICENSE). OhMyGame is by its authors; its name and logo are not covered by the licence, and this project is not affiliated with them.
