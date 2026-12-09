import React, { useId, useState } from "react";

export default function Card({
  title,
  children,
  actions,
  initialOpen = true,
  className = "",
  id,
}) {
  const [open, setOpen] = useState(initialOpen);
  const body = useId();
  return (
    <section id={id} className={"surface " + className} aria-label={title}>
      <div className="surface-head">
        <h2>
          <button
            type="button"
            aria-controls={body}
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            <span className="card-title">{title}</span>
            <svg
              className="disclosure-icon"
              width="16"
              height="16"
              viewBox="0 0 16 16"
              aria-hidden="true"
            >
              <path
                d="m5 3.5 4.5 4.5L5 12.5"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        </h2>
        {actions}
      </div>
      <div
        id={body}
        className="card-reveal"
        data-open={open}
        aria-hidden={!open}
        inert={!open}
      >
        <div className="card-clip">
          <div className="surface-body">{children}</div>
        </div>
      </div>
    </section>
  );
}
