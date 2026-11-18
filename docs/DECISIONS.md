# Decisions

- Use English by default and keep a single private course repository. Branch changes for teammate review.
- Serve small precomputed JSON clips through Vite. Keep source match files local.
- Metrica uses two 20-second home-team windows ending at manually chosen shots, one in each half. Home attacks positive x before halftime and negative x afterward, verified against shot endpoints.
- In normalized Cartesian coordinates, rotate both axes for reverse attacks. Store centered meters, then project attack distance upward and positive lateral distance to screen left.
- Resample to 51 normalized instants using the nearest available tracking sample. Reject missing stretches longer than one second. Use the median longitudinal position in the window and minimum within-group squared error over contiguous partitions. Prefer at least two players in each line, and exclude the goalkeeper. Keep membership fixed and order each polyline laterally at draw time.


- SkillCorner recommendations use consecutive BUILD UP, CREATE and FINISH rows with matching half, team and exactly adjoining frame boundaries, and no internal loss. Keep the earliest qualifying 10–30 second chain per team in each example match plus a medium block. The phase owner determines attack direction. Preserve detection flags from the jsonl alongside kloppy coordinates.
- IDSSE matches events by UTC timestamp to the nearest optical ball sample within 25 ms. Use the last revision per event ID, honor deletions, require live-ball possession for the shooting team and stop at restarts, fouls, control changes or the 30-second limit. Reject intervals under 10 seconds. Prefer a cross-half pair for the same team. Claim buildup only if the ball travels from the rear third to the final third. The two qualifying Bayern possessions are labeled possession to shot.
- Line height is mean distance from the defending goal line, width is lateral span, compactness is RMS outfield distance from the team centroid (smaller is tighter), and spacing is the longitudinal difference of adjacent line means. Charts use fixed meter scales shared across clips. The default numeric readout uses the deepest line or first gap. Click a legend item to choose another.
