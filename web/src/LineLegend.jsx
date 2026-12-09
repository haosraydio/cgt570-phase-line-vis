import React from "react";
import { colors, lineNames } from "./data";
import { dash, depthIndex } from "./markers";
import { Button, Legend, Tooltip } from "./ui";

export default function LineLegend({
  side,
  count,
  activeDepth,
  choose,
  state,
}) {
  const paint = colors(count);
  const symbols = [
    ["keeper", "Keeper", "Square shirts mark goalkeepers."],
    [
      "carrier",
      "Carrier",
      state?.player
        ? `The triangle marks #${state.player.no} ${state.player.name || ""}${state.estimated ? " (estimated from proximity to the ball)" : ""}.`
        : "A triangle marks the ball carrier when identified.",
    ],
    [
      "ball",
      "Ball",
      `The small circle marks the ball.${state?.team ? " Possession: " + state.team + "." : ""}`,
    ],
  ];
  return (
    <Legend
      className="legend pitch-legend"
      aria-label={"Pitch " + side + " legend"}
    >
      <div className="line-keys">
        {lineNames(count).map((name, i) => {
          const depth = depthIndex(count, i);
          const selected = activeDepth === depth;
          return (
            <Tooltip
              key={depth}
              text={`${name} line. Select to follow this depth on both pitches and in the measurements.`}
            >
              <Button
                aria-label={name}
                aria-pressed={selected}
                onClick={() => choose(selected ? null : depth)}
              >
                <svg
                  width="16"
                  height="8"
                  viewBox="0 0 16 8"
                  aria-hidden="true"
                >
                  <line
                    x1="0"
                    y1="4"
                    x2="16"
                    y2="4"
                    stroke={paint[i]}
                    strokeWidth="2.5"
                    strokeDasharray={dash(count, i)
                      .map((n) => n * 1.6)
                      .join(" ")}
                  />
                </svg>
                <span className="depth-name">{name}</span>
                <abbr className="depth-abbr" aria-hidden="true">
                  {["DEF", "MID", "HIGH", "ATT", "HLD"][depth]}
                </abbr>
              </Button>
            </Tooltip>
          );
        })}
      </div>
      <div className="marker-key" aria-label={"Marker legend " + side}>
        {symbols.map(([shape, name, description]) => (
          <Tooltip key={shape} text={description}>
            <span tabIndex="0" className="symbol-key">
              <i className={shape + "-symbol"} />
              {name}
            </span>
          </Tooltip>
        ))}
      </div>
    </Legend>
  );
}
