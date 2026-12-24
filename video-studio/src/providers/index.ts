import type { Mode, Provider } from "../types";
import { pollinations, horde, motion } from "./free";
import { templates } from "./templates";
import { comfyui, ollama } from "./local";
import { geminiImage, openai, stability, fal, replicate, runway } from "./cloud";

export const providers: Provider[] = [pollinations, horde, motion, templates, comfyui, ollama, geminiImage, openai, stability, fal, replicate, runway];

export const forMode = (mode: Mode) => providers.filter((p) => p.modes.includes(mode));
