export type Mode = "text2image" | "text2video" | "image2video" | "text2game";

export interface GenerateRequest {
  mode: Mode;
  prompt: string;
  /** data URL of the source image */
  image?: string;
  width: number;
  height: number;
  /** seconds, for video */
  duration: number;
}

export interface GenerateResult {
  type: "image" | "video" | "game";
  /** media URL, or the HTML source for a game */
  url: string;
  note?: string;
}

export interface Settings {
  apiKey: string;
  model: string;
  endpoint: string;
  workflow: string;
  status: (text: string) => void;
}

export interface Provider {
  id: string;
  name: string;
  modes: Mode[];
  needsApiKey: boolean;
  /** providers with the same group share one saved key */
  keyGroup?: string;
  description: string;
  setupUrl?: string;
  /** default model per mode; the user can override it in the form */
  models?: Partial<Record<Mode, string>>;
  /** default base URL for servers on the user's computer */
  endpoint?: string;
  generate(req: GenerateRequest, s: Settings): Promise<GenerateResult>;
}
