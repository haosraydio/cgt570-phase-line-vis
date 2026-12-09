import React, { useState } from "react";

export default function DirectoryMark({ file, name, tone = "neutral" }) {
  const [status, setStatus] = useState("pending");
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();
  return (
    <span className={"directory-mark " + tone} aria-hidden="true">
      {status !== "loaded" && <span className="mark-initials">{initials}</span>}
      {file && status !== "failed" && (
        <img
          alt=""
          src={import.meta.env.BASE_URL + "logos/" + file + ".png"}
          width="18"
          height="18"
          loading="lazy"
          decoding="async"
          style={{ visibility: status === "loaded" ? "visible" : "hidden" }}
          onLoad={() => setStatus("loaded")}
          onError={() => setStatus("failed")}
        />
      )}
    </span>
  );
}
