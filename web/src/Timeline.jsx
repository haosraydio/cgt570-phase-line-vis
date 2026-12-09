import React from "react";

export function phaseAt(clip, cursor) {
  const frame = clip.frames[Math.round(cursor * (clip.frames.length - 1))];
  const phase = clip.phases.findLast((p) => p.a <= frame.id && p.b >= frame.id);
  const player = clip.players.find((p) => p.id === frame.carrier);
  return {
    phase: phase?.name || clip.label,
    team: frame.possession || phase?.team || player?.team || "Unresolved",
    player,
    estimated: frame.estimated,
  };
}
export function StateReadout({ clip, cursor }) {
  const state = clip ? phaseAt(clip, cursor) : {};
  const labels = [
    state.phase || "—",
    "Possession · " + (state.team || "—"),
    "Carrier · " +
      (state.player
        ? "#" + state.player.no + (state.estimated ? " (near ball)" : "")
        : "—"),
  ];
  return (
    <div className="states">
      {labels.map((s, i) => (
        <span
          key={i}
          title={
            s +
            ". " +
            [
              "Phase at the cursor, or the clip label when no finer phase is available.",
              "Recorded possession, or the phase owner when the frame has no flag.",
              "Recorded carrier. Near ball means the nearest teammate within 2 m when no carrier was supplied.",
            ][i]
          }
        >
          {s}
        </span>
      ))}
    </div>
  );
}
