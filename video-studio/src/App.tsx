import { useState, useEffect, useMemo } from "react";
import { providers, getProvider } from "./providers";
import type { Mode, GenerateResult } from "./types";
import { getApiKey, setApiKey, getEndpoint, setEndpoint, getWorkflow, setWorkflow } from "./lib/storage";
import { getProxyUrl, setProxyUrl } from "./lib/proxy";
import { downloadUrl } from "./lib/utils";

const MODES: { id: Mode; label: string }[] = [
  { id: "text2image", label: "Text → Image" },
  { id: "text2video", label: "Text → Video" },
  { id: "image2video", label: "Image → Video" },
];

export default function App() {
  const [mode, setMode] = useState<Mode>("text2image");
  const [providerId, setProviderId] = useState("openai");
  const [prompt, setPrompt] = useState("");
  const [image, setImage] = useState<string | null>(null);
  const [width, setWidth] = useState(512);
  const [height, setHeight] = useState(512);
  const [duration, setDuration] = useState(5);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<GenerateResult | null>(null);
  const [tab, setTab] = useState<"generate" | "settings" | "setup">("generate");

  // settings state
  const [endpoint, setEndpointState] = useState(getEndpoint());
  const [workflow, setWorkflowState] = useState(getWorkflow());
  const [proxyUrl, setProxyUrlState] = useState(getProxyUrl());
  const [keys, setKeys] = useState<Record<string, string>>({});

  useEffect(() => {
    const all: Record<string, string> = {};
    providers.forEach((p) => { all[p.id] = getApiKey(p.id) || ""; });
    setKeys(all);
  }, []);

  const available = useMemo(
    () => providers.filter((p) => p.capabilities.includes(mode)),
    [mode]
  );

  useEffect(() => {
    if (!available.find((p) => p.id === providerId)) {
      setProviderId(available[0]?.id || "");
    }
  }, [mode, available, providerId]);

  const provider = getProvider(providerId);

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => setImage(r.result as string);
    r.readAsDataURL(f);
  }

  async function generate() {
    if (!provider) return;
    const apiKey = (keys[providerId] || getApiKey(provider.id) || "").trim();
    if (provider.needsApiKey && !apiKey) {
      setError(`${provider.name} needs an API key. Open Settings → API keys, paste your key, and Save.`);
      return;
    }
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const res = await provider.generate(
        { mode, prompt, image: image || undefined, width, height, duration },
        { apiKey, endpoint, workflow }
      );
      setResult(res);
    } catch (e: any) {
      setError(e?.message || String(e));
    } finally {
      setLoading(false);
    }
  }

  function saveSettings() {
    setEndpoint(endpoint);
    setWorkflow(workflow);
    setProxyUrl(proxyUrl);
    setProxyUrlState(proxyUrl);
    Object.entries(keys).forEach(([id, v]) => setApiKey(id, v));
    alert("Saved");
  }

  return (
    <div className="app">
      <header>
        <h1>🎬 Video Studio</h1>
        <p>Generate images & videos from text or images — with or without an API key.</p>
        <nav>
          <button className={tab === "generate" ? "active" : ""} onClick={() => setTab("generate")}>Generate</button>
          <button className={tab === "settings" ? "active" : ""} onClick={() => setTab("settings")}>Settings</button>
          <button className={tab === "setup" ? "active" : ""} onClick={() => setTab("setup")}>Local setup</button>
        </nav>
      </header>

      {tab === "generate" && (
        <main>
          <div className="row">
            <label>Mode</label>
            <div className="chips">
              {MODES.map((m) => (
                <button key={m.id} className={mode === m.id ? "chip active" : "chip"} onClick={() => setMode(m.id)}>{m.label}</button>
              ))}
            </div>
          </div>

          <div className="row">
            <label>Provider</label>
            <select value={providerId} onChange={(e) => setProviderId(e.target.value)}>
              {available.map((p) => (
                <option key={p.id} value={p.id}>{p.name} {p.local ? "(local, no key)" : "(cloud)"}</option>
              ))}
            </select>
          </div>

          {provider && (
            <div className="provider-info">
              <b>{provider.name}</b> — {provider.description}
              {provider.needsApiKey && !(keys[provider.id] || getApiKey(provider.id))?.trim() && (
                <span className="warn"> ⚠ API key not set (Settings)</span>
              )}
              {provider.setupUrl && (
                <div><a href={provider.setupUrl} target="_blank" rel="noreferrer">Get key / install →</a></div>
              )}
            </div>
          )}

          <div className="row">
            <label>Prompt</label>
            <textarea value={prompt} onChange={(e) => setPrompt(e.target.value)} rows={4} placeholder="Describe what you want..." />
          </div>

          {mode === "image2video" && (
            <div className="row">
              <label>Source image</label>
              <input type="file" accept="image/*" onChange={onFile} />
              {image && <img src={image} alt="src" className="preview" />}
            </div>
          )}

          <div className="row inline">
            <label>Width</label>
            <input type="number" value={width} onChange={(e) => setWidth(+e.target.value)} />
            <label>Height</label>
            <input type="number" value={height} onChange={(e) => setHeight(+e.target.value)} />
            {(mode === "text2video" || mode === "image2video") && (
              <>
                <label>Duration (s)</label>
                <input type="number" value={duration} onChange={(e) => setDuration(+e.target.value)} />
              </>
            )}
          </div>

          <button className="primary" onClick={generate} disabled={loading || !prompt}>
            {loading ? "Generating..." : "Generate"}
          </button>

          {error && <div className="error">{error}</div>}

          {result && (
            <div className="result">
              <h3>Result</h3>
              {result.type === "image" ? (
                <img src={result.url} alt="result" />
              ) : (
                <video src={result.url} controls autoPlay loop />
              )}
              <div>
                <button onClick={() => downloadUrl(result.url, `result.${result.type === "image" ? "png" : "mp4"}`)}>Download</button>
              </div>
            </div>
          )}
        </main>
      )}

      {tab === "settings" && (
        <main>
          <h2>Settings</h2>
          <div className="row">
            <label>Local endpoint base URL</label>
            <input value={endpoint} onChange={(e) => setEndpointState(e.target.value)} placeholder="http://127.0.0.1:8188" />
            <small>Used by ComfyUI and "Local HTTP endpoint" providers.</small>
          </div>
          <div className="row">
            <label>ComfyUI workflow JSON (optional)</label>
            <textarea value={workflow} onChange={(e) => setWorkflowState(e.target.value)} rows={8} placeholder='Paste a ComfyUI workflow (API format) for video/image-to-video...' />
          </div>
          <div className="row">
            <label>Proxy URL (optional, for CORS-blocked providers)</label>
            <input value={proxyUrl} onChange={(e) => setProxyUrlState(e.target.value)} placeholder="/proxy or http://127.0.0.1:3007" />
            <small>Leave empty for direct calls. In dev, /proxy is built in. For production, run: node server/proxy.mjs</small>
          </div>
          <h3>API keys</h3>
          {providers.filter((p) => p.needsApiKey).map((p) => (
            <div className="row" key={p.id}>
              <label>{p.name}</label>
              <input
                type="password"
                value={keys[p.id] || ""}
                onChange={(e) => {
                  const v = e.target.value;
                  setKeys({ ...keys, [p.id]: v });
                  setApiKey(p.id, v.trim());
                }}
                placeholder="paste key"
              />
            </div>
          ))}
          <button className="primary" onClick={saveSettings}>Save</button>
          <p className="note">Keys are stored in your browser (localStorage) only. They never leave your machine except to call the provider.</p>
        </main>
      )}

      {tab === "setup" && (
        <main>
          <h2>Run AI video models locally (no API key)</h2>
          <p>These run on your own computer. They need a capable GPU. Follow the repo instructions.</p>
          <div className="setup-card">
            <h3>1. Wan 2.2 ⭐ (recommended)</h3>
            <p>Free, open-source text-to-video & image-to-video. 720p with 5B model.</p>
            <code>git clone https://github.com/Wan-Video/Wan2.2.git && cd Wan2.2</code>
            <p>See repo README for model download and run commands. Then expose via ComfyUI or its API and set the endpoint here.</p>
            <a href="https://github.com/Wan-Video/Wan2.2" target="_blank" rel="noreferrer">GitHub →</a>
          </div>
          <div className="setup-card">
            <h3>2. LTX Desktop</h3>
            <p>Free desktop app. Needs NVIDIA GPU ~15 GB VRAM.</p>
            <a href="https://github.com/Lightricks/LTX-Desktop" target="_blank" rel="noreferrer">GitHub →</a>
          </div>
          <div className="setup-card">
            <h3>3. CogVideoX</h3>
            <p>Open-source text/image-to-video, runs locally via Python.</p>
            <code>git clone https://github.com/zai-org/CogVideo && cd CogVideo</code>
            <a href="https://github.com/zai-org/CogVideo" target="_blank" rel="noreferrer">GitHub →</a>
          </div>
          <div className="setup-card">
            <h3>4. ComfyUI + Wan 2.2</h3>
            <p>Visual workflow. Can run with ~6 GB VRAM (quantized).</p>
            <code>git clone https://github.com/comfyanonymous/ComfyUI.git</code>
            <code>git clone https://github.com/Cordux/ComfyUI-Wan2.2-workflow.git</code>
            <a href="https://github.com/Cordux/ComfyUI-Wan2.2-workflow" target="_blank" rel="noreferrer">Workflow repo →</a>
          </div>
          <h3>GPU guide</h3>
          <table>
            <tr><th>GPU</th><th>Suggested</th></tr>
            <tr><td>NVIDIA 6 GB VRAM</td><td>ComfyUI + quantized Wan 2.2</td></tr>
            <tr><td>NVIDIA 8–12 GB VRAM</td><td>Wan 2.2 optimized workflow</td></tr>
            <tr><td>NVIDIA 16 GB+ VRAM</td><td>LTX Desktop</td></tr>
            <tr><td>No dedicated GPU</td><td>Use cloud providers with API key</td></tr>
          </table>
          <p>Tip: run ComfyUI, then set its URL (http://127.0.0.1:8188) in Settings → Local endpoint, and paste a workflow JSON for video generation.</p>
        </main>
      )}
    </div>
  );
}
