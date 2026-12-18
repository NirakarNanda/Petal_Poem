"use client";

import { useEffect, useRef } from "react";

/**
 * The garden itself. The 3D engine (Three.js) is loaded lazily in the
 * browser only; this component renders the frame around it — header,
 * counter, controls and the poem card — which the engine wires up by id.
 */
export default function PoemGarden() {
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return; // grow the garden only once
    started.current = true;
    import("../lib/garden-engine")
      .then((mod) => mod.startGarden())
      .catch((err) => {
        const box = document.getElementById("error");
        if (box) {
          box.style.display = "block";
          box.textContent =
            "The garden stumbled: " + (err instanceof Error ? err.message : String(err));
        }
      });
  }, []);

  return (
    <>
      <div
        id="scene"
        aria-label="A 3D flower garden at sunset. Tap any flower to read the poem it is hiding."
      />
      <div className="vignette" />

      <header>
        <div className="brand">
          <h1>The Poem Garden</h1>
          <p>a garden that never wilts</p>
        </div>
        <div className="counter" role="status" aria-label="Poems discovered">
          <span className="dot" aria-hidden="true" />
          <span>
            <b id="foundCount">0</b> / <b id="totalCount">–</b> poems found
          </span>
        </div>
      </header>

      <p className="hint" id="hint">
        Tap any flower — each one is hiding a poem.
      </p>
      <p className="toast" id="toast" role="status" />
      <p className="drag-note">Drag to look around · scroll or pinch to wander closer</p>

      <nav className="controls" aria-label="Garden controls">
        <button className="btn primary" id="pickBtn" type="button">
          Pick a flower for me
        </button>
        <div className="time-control">
          <span aria-hidden="true">☀</span>
          <input
            type="range"
            id="timeSlider"
            min={0}
            max={100}
            defaultValue={8}
            aria-label="Time of day, from sunset to night"
          />
          <span aria-hidden="true">☾</span>
        </div>
        <button className="btn" id="nightBtn" type="button">
          Let night fall
        </button>
        <button
          className="btn round"
          id="soundBtn"
          type="button"
          aria-pressed="false"
          aria-label="Toggle gentle garden sounds"
          title="Gentle garden sounds"
        >
          ♪
        </button>
      </nav>

      <section
        className="poem-card"
        id="poemCard"
        role="dialog"
        aria-modal="false"
        aria-labelledby="poemTitle"
        aria-hidden="true"
      >
        <button className="icon-btn" id="closeBtn" type="button" aria-label="Close poem">
          ✕
        </button>
        <span className="flower-tag">
          <span className="swatch" id="poemSwatch" />
          <span id="poemFlower">Rose</span>
        </span>
        <h2 id="poemTitle">A poem</h2>
        <div className="rule" />
        <p className="lines" id="poemLines" />
        <p className="meta" id="poemMeta" />
        <div className="poem-actions">
          <button className="btn primary" id="nextBtn" type="button">
            Next flower →
          </button>
          <button className="btn" id="copyBtn" type="button">
            Copy poem
          </button>
        </div>
      </section>

      <div id="error" role="alert" />
      <noscript>
        <div
          style={{
            position: "fixed",
            inset: 0,
            display: "grid",
            placeItems: "center",
            padding: 24,
            textAlign: "center",
          }}
        >
          This garden needs JavaScript to grow. Please enable it to wander among the flowers.
        </div>
      </noscript>
    </>
  );
}
