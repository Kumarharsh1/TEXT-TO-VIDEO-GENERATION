export type Mode = "text2image" | "text2video" | "image2video";

export type Capability = Mode;

export interface GenerateRequest {
  mode: Mode;
  prompt: string;
  /** data URL or remote URL of source image for image2video */
  image?: string;
  width?: number;
  height?: number;
  /** seconds, for video */
  duration?: number;
  fps?: number;
  seed?: number;
  extra?: Record<string, unknown>;
}

export interface GenerateResult {
  type: "image" | "video";
  url: string;
  mimeType: string;
  provider: string;
  meta?: Record<string, unknown>;
}

export interface ProviderContext {
  apiKey?: string;
  endpoint?: string;
  /** ComfyUI workflow override */
  workflow?: string;
}

export interface Provider {
  id: string;
  name: string;
  /** needs an API key to run */
  needsApiKey: boolean;
  /** runs fully on the user's machine */
  local: boolean;
  capabilities: Capability[];
  description: string;
  /** where to get a key / how to install */
  setupUrl?: string;
  /** short install/setup hint */
  setupHint?: string;
  generate(req: GenerateRequest, ctx: ProviderContext): Promise<GenerateResult>;
}
