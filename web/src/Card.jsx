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
            aria-controls={body}
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            {title}
            <span aria-hidden="true">{open ? "−" : "+"}</span>
          </button>
        </h2>
        {actions}
      </div>
      <div id={body} hidden={!open} className="surface-body">
        {children}
      </div>
    </section>
  );
}
