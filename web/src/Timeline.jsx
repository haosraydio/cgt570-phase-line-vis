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
