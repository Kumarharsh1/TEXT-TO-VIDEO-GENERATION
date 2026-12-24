import { useEffect, useState } from "react";
import { forMode } from "./providers";
import { blobToDataUrl } from "./lib/http";
import type { GenerateResult, Mode } from "./types";
import Mascot, { CREW } from "./Mascot";

const MODES: { id: Mode; label: string; icon: string; ideas: string[] }[] = [
  { id: "text2image", label: "Text → Image", icon: "🎨", ideas: ["A lighthouse on a rocky coast at golden hour, photograph", "A glass greenhouse on Mars at dusk", "Macro photo of dew on a fern"] },
  { id: "text2video", label: "Text → Video", icon: "🎬", ideas: ["Waves rolling onto a beach at sunrise, slow camera push", "A paper boat sailing down a rainy street", "Clouds racing over snowy mountains"] },
  { id: "image2video", label: "Image → Video", icon: "✨", ideas: ["Slow zoom in", "Zoom out and pan left", "Gentle pan right"] },
  { id: "text2game", label: "Text → Game", icon: "🎮", ideas: ["A fast green snake game", "Slow pink pong", "Catch the yellow blocks"] },
];

const SIZES = { Square: [512, 512], Landscape: [1280, 720], Portrait: [720, 1280] } as const;

const load = (key: string) => {
  try {
    return localStorage.getItem(`studio.${key}`) ?? "";
  } catch {
    return "";
  }
};
const save = (key: string, value: string) => {
  try {
    localStorage.setItem(`studio.${key}`, value);
  } catch {
    // Private windows may refuse storage; the value still works for this visit.
  }
};

export default function App() {
  const [mode, setMode] = useState<Mode>("text2image");
  const [providerId, setProviderId] = useState("horde");
  const [prompt, setPrompt] = useState("");
  const [image, setImage] = useState("");
  const [size, setSize] = useState<keyof typeof SIZES>("Square");
  const [duration, setDuration] = useState(5);
  const [apiKey, setApiKey] = useState("");
  const [model, setModel] = useState("");
  const [endpoint, setEndpoint] = useState("");
  const [workflow, setWorkflow] = useState(load("workflow"));
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [result, setResult] = useState<GenerateResult | null>(null);
  const [busy, setBusy] = useState(false);

  const available = forMode(mode);
  const provider = available.find((p) => p.id === providerId) ?? available[0];
  const keyName = `key.${provider.keyGroup ?? provider.id}`;

  useEffect(() => {
    setApiKey(load(keyName));
    setModel(load(`model.${provider.id}.${mode}`) || provider.models?.[mode] || "");
    setEndpoint(load(`endpoint.${provider.id}`) || provider.endpoint || "");
    setError("");
  }, [provider, mode, keyName]);

  async function generate() {
    setError("");
    if (provider.needsApiKey && !apiKey.trim()) return setError(`${provider.name} needs an API key. Paste it above, or pick a free option.`);
    if (mode === "image2video" && !image) return setError("Choose a source image first.");
    setBusy(true);
    setResult(null);
    setStatus("Working…");
    const [width, height] = SIZES[size];
    try {
      setResult(
        await provider.generate(
          { mode, prompt: prompt.trim(), image: mode === "image2video" ? image : undefined, width, height, duration },
          { apiKey: apiKey.trim(), model: model.trim(), endpoint: endpoint.trim(), workflow, status: setStatus },
        ),
      );
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      setError(message === "Failed to fetch" ? "Could not reach the service. Is it running, and does it allow this website?" : message);
    } finally {
      setBusy(false);
      setStatus("");
    }
  }

  const { ideas } = MODES.find((m) => m.id === mode)!;
  const crew = CREW[mode];
  const file = result?.type === "game" ? "game.html" : result?.type === "video" ? "video.webm" : "image.png";
  const href = result && (result.type === "game" ? `data:text/html;charset=utf-8,${encodeURIComponent(result.url)}` : result.url);

  return (
    <div className="app" data-mode={mode}>
      <div className="sky" aria-hidden="true">
        <i /><i /><i />
        {Array.from({ length: 18 }, (_, n) => <b key={n} style={{ left: `${(n * 53) % 100}%`, top: `${(n * 37) % 100}%`, animationDelay: `${(n % 6) * 0.7}s` }} />)}
      </div>
      <header>
        <div>
          <span className="badge">Free options · Your own keys</span>
          <h1>Type it. <em>Watch it come alive.</em></h1>
          <p>Text to Video Studio makes images, videos and browser games from words or a picture.</p>
        </div>
        <div className="buddy">
          <p className="bubble" key={mode + String(busy)}>{busy ? "Working on it…" : crew.line}</p>
          <Mascot mode={mode} busy={busy} />
          <strong>{crew.name}</strong>
        </div>
      </header>
      <nav>
        {MODES.map((m) => (
          <button key={m.id} aria-label={m.label} aria-pressed={m.id === mode} className={m.id === mode ? "active" : ""} data-mode={m.id} disabled={busy} onClick={() => { setMode(m.id); setResult(null); }}>
            <span>{m.icon}</span>
            {m.label}
            <small>with {CREW[m.id].name}</small>
          </button>
        ))}
      </nav>
      <main>
        <label>
          Engine
          <select value={provider.id} disabled={busy} onChange={(e) => setProviderId(e.target.value)}>
            <optgroup label="No API key">
              {available.filter((p) => !p.needsApiKey).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </optgroup>
            <optgroup label="With your API key">
              {available.filter((p) => p.needsApiKey).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </optgroup>
          </select>
        </label>
        <p className="hint">
          {provider.description} {provider.setupUrl && <a href={provider.setupUrl} target="_blank" rel="noreferrer">{provider.needsApiKey ? "Get a key" : "Learn more"}</a>}
        </p>

        {provider.needsApiKey && (
          <label>
            API key <small>saved only in this browser</small>
            <input type="password" autoComplete="off" value={apiKey} onChange={(e) => { setApiKey(e.target.value); save(keyName, e.target.value.trim()); }} />
          </label>
        )}
        {provider.models?.[mode] && (
          <label>
            Model <small>change it if the provider renames it</small>
            <input value={model} onChange={(e) => { setModel(e.target.value); save(`model.${provider.id}.${mode}`, e.target.value); }} />
          </label>
        )}
        {provider.endpoint && (
          <label>
            Server address
            <input value={endpoint} onChange={(e) => { setEndpoint(e.target.value); save(`endpoint.${provider.id}`, e.target.value); }} />
          </label>
        )}
        {provider.id === "comfyui" && (
          <label>
            Workflow JSON <small>{"API format. Use {{prompt}} and {{image}}"}</small>
            <textarea rows={4} value={workflow} onChange={(e) => { setWorkflow(e.target.value); save("workflow", e.target.value); }} />
          </label>
        )}

        {mode === "image2video" && (
          <label>
            Source image
            <input type="file" accept="image/*" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setImage(await blobToDataUrl(f)); }} />
            {image && <img className="preview" src={image} alt="Your source" />}
          </label>
        )}

        <label>
          Prompt
          <textarea rows={3} value={prompt} placeholder={ideas[0]} onChange={(e) => setPrompt(e.target.value)} />
        </label>
        <div className="ideas">
          {ideas.map((idea) => <button key={idea} type="button" onClick={() => setPrompt(idea)}>{idea}</button>)}
        </div>

        {mode !== "text2game" && (
          <div className="inline">
            <label>
              Shape
              <select value={size} onChange={(e) => setSize(e.target.value as keyof typeof SIZES)}>
                {Object.keys(SIZES).map((s) => <option key={s}>{s}</option>)}
              </select>
            </label>
            {mode !== "text2image" && (
              <label>
                Seconds <small>if the engine allows</small>
                <input type="number" min={2} max={10} value={duration} onChange={(e) => setDuration(Math.min(10, Math.max(2, +e.target.value || 5)))} />
              </label>
            )}
          </div>
        )}

        <button className="primary" disabled={busy || !prompt.trim()} onClick={generate}>{busy ? "Generating…" : "Generate"}</button>
        {busy && <div className="loader" aria-hidden="true"><i /></div>}
        {status && <p className="status" role="status">{status}</p>}
        {error && <p className="error" role="alert">{error}</p>}

        {result && href && (
          <section className="result">
            {result.type === "image" && <img src={result.url} alt={prompt} />}
            {result.type === "video" && <video src={result.url} controls autoPlay loop muted playsInline />}
            {result.type === "game" && <iframe title="Your game" sandbox="allow-scripts" srcDoc={result.url} onLoad={(e) => e.currentTarget.focus()} />}
            {result.note && <p className="hint">{result.note}</p>}
            <a className="download" href={href} download={file} target="_blank" rel="noreferrer">Download</a>
          </section>
        )}
      </main>
      <footer>Keys for OpenAI, Stability, fal.ai, Replicate and Runway pass through this site's server to reach the provider; it does not store or log them.</footer>
    </div>
  );
}
