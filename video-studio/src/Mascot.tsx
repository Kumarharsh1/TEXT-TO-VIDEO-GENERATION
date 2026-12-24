import { useEffect, useRef } from "react";
import type { Mode } from "./types";

/** Original characters, one per mode: Pix, Reel, Zoomi and Bit. */
export const CREW: Record<Mode, { name: string; line: string; body: string; shade: string }> = {
  text2image: { name: "Pix", line: "Describe it and I'll paint it.", body: "#ff7aa8", shade: "#e2457e" },
  text2video: { name: "Reel", line: "Lights, camera, words!", body: "#ffb347", shade: "#f07f13" },
  image2video: { name: "Zoomi", line: "Hand me a photo. I'll make it move.", body: "#3ee0c8", shade: "#12a995" },
  text2game: { name: "Bit", line: "Ready player one? Name your game.", body: "#9d8cff", shade: "#6a52e8" },
};

function Gear({ mode, shade }: { mode: Mode; shade: string }) {
  if (mode === "text2image")
    return (
      <g className="wave">
        <path d="M164 118 L192 74" stroke="#ffd9a0" strokeWidth="7" strokeLinecap="round" />
        <path d="M188 78 q-2 -24 20 -30 q4 22 -12 34 z" fill="#fff" />
        <circle cx="62" cy="42" r="10" fill={shade} />
        <path d="M58 52 q42 -34 92 0 z" fill={shade} />
      </g>
    );
  if (mode === "text2video")
    return (
      <>
        {[72, 148].map((x) => (
          <g key={x} className="spin" style={{ transformOrigin: `${x}px 40px` }}>
            <circle cx={x} cy="40" r="26" fill={shade} />
            {[0, 120, 240].map((a) => (
              <circle key={a} cx={x + 13 * Math.cos((a * Math.PI) / 180)} cy={40 + 13 * Math.sin((a * Math.PI) / 180)} r="6" fill="#fff" />
            ))}
          </g>
        ))}
      </>
    );
  if (mode === "image2video")
    return (
      <g className="wave">
        <rect x="160" y="112" width="48" height="36" rx="8" fill="#fff" />
        <circle cx="184" cy="130" r="11" fill={shade} />
        <circle cx="187" cy="127" r="3" fill="#fff" />
      </g>
    );
  return (
    <>
      <path d="M110 46 V18" stroke={shade} strokeWidth="6" />
      <circle className="blinklight" cx="110" cy="16" r="9" fill="#ffe66d" />
      <g className="wave">
        <rect x="62" y="156" width="96" height="36" rx="18" fill="#241b4d" />
        <path d="M80 166v16M72 174h16" stroke="#fff" strokeWidth="5" />
        <circle cx="132" cy="168" r="5" fill="#ff7aa8" />
        <circle cx="145" cy="178" r="5" fill="#3ee0c8" />
      </g>
    </>
  );
}

export default function Mascot({ mode, busy }: { mode: Mode; busy: boolean }) {
  const ref = useRef<SVGSVGElement>(null);
  const { body, shade, name } = CREW[mode];

  // The eyes follow the pointer.
  useEffect(() => {
    const look = (e: PointerEvent) => {
      const box = ref.current?.getBoundingClientRect();
      if (!box) return;
      const dx = e.clientX - (box.left + box.width / 2);
      const dy = e.clientY - (box.top + box.height / 2);
      const k = 6 / Math.max(Math.hypot(dx, dy), 1);
      ref.current!.style.setProperty("--x", `${dx * k}px`);
      ref.current!.style.setProperty("--y", `${dy * k}px`);
    };
    addEventListener("pointermove", look);
    return () => removeEventListener("pointermove", look);
  }, []);

  return (
    <svg ref={ref} className={busy ? "mascot working" : "mascot"} viewBox="0 0 220 220" role="img" aria-label={`${name}, your helper`}>
      <ellipse cx="110" cy="208" rx="62" ry="8" fill="#000" opacity=".22" />
      <g className="bob">
        <path d="M76 188 q-6 18 -18 14M144 188 q6 18 18 14" stroke={shade} strokeWidth="11" strokeLinecap="round" fill="none" />
        <path d="M110 46 C166 46 184 92 180 136 C176 180 150 196 110 196 C70 196 44 180 40 136 C36 92 54 46 110 46Z" fill={body} />
        <path d="M68 78 q14 -20 36 -22" stroke="#fff" strokeWidth="9" strokeLinecap="round" fill="none" opacity=".55" />
        <g className="eyes">
          {[86, 134].map((x) => (
            <g key={x}>
              <ellipse cx={x} cy="110" rx="17" ry="20" fill="#fff" />
              <g className="pupil">
                <circle cx={x} cy="112" r="9" fill="#1d1438" />
                <circle cx={x + 3} cy="108" r="3" fill="#fff" />
              </g>
            </g>
          ))}
        </g>
        <circle cx="66" cy="138" r="8" fill="#fff" opacity=".35" />
        <circle cx="154" cy="138" r="8" fill="#fff" opacity=".35" />
        {busy ? <circle cx="110" cy="146" r="9" fill="#1d1438" /> : <path d="M92 138 q18 22 36 0" fill="#1d1438" />}
        <Gear mode={mode} shade={shade} />
      </g>
    </svg>
  );
}
