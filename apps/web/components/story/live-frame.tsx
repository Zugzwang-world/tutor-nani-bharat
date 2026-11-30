"use client";
// The live panel: a page of this app in an iframe, laid out at spec.w x spec.h and scaled with a transform to fit,
// inside a screen or phone frame. Only the chapter in view mounts its iframe (two Nani pages at once would speak
// twice). On a phone a "screen" panel shows its still and the open links instead; a "phone" panel stays live.
import { useEffect, useRef, useState } from "react";
import type { LiveSpec } from "./types";
import { STORY } from "./content";

const PAD = { screen: 10, phone: 12 };

export function LiveFrame({
  spec,
  active,
  phone,
  onFrame,
}: {
  spec: LiveSpec;
  active: boolean;
  phone: boolean;
  onFrame?: (el: HTMLIFrameElement | null) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [cw, setCw] = useState(0);
  const [vh, setVh] = useState(() => window.innerHeight);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setCw(e.contentRect.width));
    ro.observe(el);
    const onR = () => setVh(window.innerHeight);
    window.addEventListener("resize", onR);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", onR);
    };
  }, []);

  const pad = PAD[spec.frame];
  const showStill = phone && spec.frame === "screen";
  const maxW = (spec.frame === "phone" ? Math.min(cw, 360) : cw) - pad * 2;
  const maxH = Math.max(260, vh * (spec.frame === "phone" ? 0.78 : 0.7));
  const scale = cw > 0 ? Math.max(0.1, Math.min(maxW / spec.w, maxH / spec.h)) : 0;
  const w = Math.floor(spec.w * scale);
  const h = Math.floor(spec.h * scale);

  return (
    <figure className={`sty-lf sty-lf-${spec.frame}`} data-live={active && !showStill ? "on" : "off"}>
      <div className="sty-lf-measure" ref={box}>
        {showStill ? (
          <div className="sty-lf-still">
            {spec.still ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={spec.still} alt={`${spec.label}, a still`} loading="lazy" />
            ) : (
              <p className="sty-lf-rest">{spec.label}: open it full screen below.</p>
            )}
          </div>
        ) : (
          <div className="sty-lf-device" style={{ width: w + pad * 2, padding: pad }}>
            {spec.frame === "screen" && (
              <div className="sty-lf-bar" aria-hidden="true">
                <i />
                <i />
                <i />
                <span>{spec.src}</span>
              </div>
            )}
            <div className="sty-lf-view" style={{ width: w, height: h }}>
              {active && scale > 0 ? (
                <iframe
                  ref={onFrame}
                  src={spec.src}
                  title={spec.label}
                  width={spec.w}
                  height={spec.h}
                  style={{ width: spec.w, height: spec.h, transform: `scale(${scale})` }}
                  allow="microphone; autoplay; clipboard-read; clipboard-write"
                />
              ) : (
                <p className="sty-lf-rest">{spec.label}</p>
              )}
            </div>
          </div>
        )}
      </div>
      <figcaption className="sty-lf-cap">
        <span className="sty-chip" data-tone="cloud">
          {spec.label}
        </span>
        {spec.open.map((o) => (
          <a key={o.href + o.text} href={o.href} target="_blank" rel="noreferrer">
            {o.text} ↗
          </a>
        ))}
        <span className="sty-chip" data-tone="honest" title={STORY.honest.shared}>
          Shared live demo
        </span>
      </figcaption>
    </figure>
  );
}
