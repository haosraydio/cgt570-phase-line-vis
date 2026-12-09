import React, { useLayoutEffect, useRef, useState } from "react";

const steps = [
  [
    ".pitch-slot",
    "Read the pitch",
    "The team attacks up, and each colored line connects players at the same depth.",
  ],
  [
    ".time",
    "Shared timeline",
    "Press Play or move the scrubber to see where each team is at that moment.",
  ],
  [
    ".mode-switch",
    "Simple and Pro",
    "Switch to Pro to choose comparison clips, inspect event markers and adjust the display.",
  ],
  [
    "#metrics",
    "The numbers",
    "Line height measures distance from goal, and smaller compactness means the players are closer together.",
  ],
  [
    ".pitch-slot",
    "One player",
    "Choose a player to highlight their line and compare their movement so far with their full match.",
  ],
];

export default function Tutorial({ onClose, recovery }) {
  const [step, setStep] = useState(0);
  const dialog = useRef(null);
  const panel = useRef(null);
  const next = useRef(null);
  const [selector, title, instruction] = steps[step];

  useLayoutEffect(() => {
    // The guide brings its target into view on each fresh analysis visit.
    // A later native history restoration would pull that target off screen.
    const restoration = history.scrollRestoration;
    history.scrollRestoration = "manual";
    const el = dialog.current;
    const y = window.scrollY;
    el.show();
    next.current.focus({ preventScroll: true });
    return () => {
      el.close();
      history.scrollRestoration = restoration;
      window.scrollTo({ top: y, behavior: "instant" });
    };
  }, []);

  useLayoutEffect(() => {
    const target =
      document.querySelector(selector) ?? document.querySelector(".pitch-slot");
    target.classList.add("tutorial-target");
    const box = panel.current;
    function position() {
      const r = target.getBoundingClientRect();
      const { width, height } = box.getBoundingClientRect();
      const viewport = dialog.current.getBoundingClientRect();
      const below = r.bottom + 8;
      const top =
        below + height <= viewport.height - 8 ? below : r.top - height - 8;
      const x = Math.max(8, Math.min(r.left, viewport.width - width - 8));
      const y = Math.max(8, Math.min(top, viewport.height - height - 8));
      box.style.transform = `translate(${x}px, ${y}px)`;
    }
    target.scrollIntoView({
      block: "center",
      inline: "nearest",
      behavior: "instant",
    });
    position();
    const observer = new ResizeObserver(position);
    observer.observe(box);
    observer.observe(target);
    window.addEventListener("resize", position);
    window.addEventListener("scroll", position, true);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", position);
      window.removeEventListener("scroll", position, true);
      target.classList.remove("tutorial-target");
    };
  }, [selector]);

  function finish() {
    dialog.current.close();
    onClose();
  }
  useLayoutEffect(() => {
    function escape(event) {
      if (event.key === "Escape" && !document.querySelector("dialog:modal")) {
        event.preventDefault();
        onClose();
      }
    }
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [onClose]);

  function advance() {
    if (step === steps.length - 1) finish();
    else setStep(step + 1);
  }
  return (
    <dialog
      ref={dialog}
      className="tutorial"
      aria-labelledby="tutorial-title"
      aria-describedby="tutorial-text"
      onCancel={(e) => {
        e.preventDefault();
        finish();
      }}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
          e.preventDefault();
          if (e.key === "ArrowRight") advance();
          else setStep(Math.max(0, step - 1));
        }
      }}
    >
      <div className="tutorial-panel" ref={panel}>
        <div className="tutorial-heading" aria-live="polite" aria-atomic="true">
          <h2 id="tutorial-title">{title}</h2>
          <span>
            {step + 1} / {steps.length}
          </span>
        </div>
        <p id="tutorial-text">
          {recovery && step === 1
            ? "Zero is when each team wins the ball, so the lanes show seconds before and after recovery."
            : instruction}
        </p>
        <div className="tutorial-actions">
          <button onClick={finish}>Skip</button>
          <button onClick={() => setStep(step - 1)} disabled={!step}>
            Back
          </button>
          <button ref={next} onClick={advance}>
            {step === steps.length - 1 ? "Done" : "Next"}
          </button>
        </div>
      </div>
    </dialog>
  );
}
