import React from "react";
import { colors, lineNames } from "./data";
import { dash, depths, depthIndex } from "./markers";

export default function LineLegend({ counts, activeDepth, choose }) {
  const count = Math.max(...counts);
  const paint = colors(count);
  const mixed = counts.some((n) => n !== count);
  return (
    <>
    <div className={"legend" + (count === 5 ? " five-lines" : "")}>
      <span className="legend-title">Formation lines</span>
      {lineNames(count).map((name, i) => {
        const depth = depthIndex(count, i);
        const selected = activeDepth === depth;
        const localNames = counts.flatMap((n, side) => {
          const local = depths[n].indexOf(depth);
          return local < 0
            ? []
            : [(side ? "B · " : "A · ") + lineNames(n)[local]];
        });
        return (
          <button
            key={depth}
            title={mixed ? localNames.join(" / ") : name}
            aria-label={name}
            aria-pressed={selected}
            onClick={() => choose(selected ? null : depth)}
            style={{ "--depth-slot": count === 5 ? i + 1 : depth + 1 }}
          >
            <svg width="16" height="6" aria-hidden="true">
              <line
                x2="16"
                y1="3"
                y2="3"
                stroke={paint[i]}
                strokeWidth="2.4"
                strokeDasharray={dash(count, i)
                  .map((x) => x * 1.6)
                  .join(" ")}
              />
            </svg>
            <span>{name}</span>
          </button>
        );
      })}
      <a className="settings-link" href="#layers">
        Display settings ↓
      </a>
    </div>
    <p className="legend-reading">Blue marks the backs, gold the midfield and red the forwards. Extra lines use purple for high midfield and teal for holding. Match the colors and stroke patterns across pitches.</p>
    </>
  );
}
