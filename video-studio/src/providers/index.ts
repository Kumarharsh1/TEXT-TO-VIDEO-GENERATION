import type { Provider } from "../types";
import { openai } from "./openai";
import { stability } from "./stability";
import { replicate } from "./replicate";
import { fal } from "./fal";
import { runway } from "./runway";
import { huggingface } from "./huggingface";
import { comfyui } from "./comfyui";
import { localEndpoint } from "./local";

import { pollinations } from "./pollinations";

export const providers: Provider[] = [
  pollinations,
  openai,
  stability,
  replicate,
  fal,
  runway,
  huggingface,
  comfyui,
  localEndpoint,
];

export function getProvider(id: string): Provider | undefined {
  return providers.find((p) => p.id === id);
}
