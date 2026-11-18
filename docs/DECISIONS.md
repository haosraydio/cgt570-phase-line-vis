# Decisions

- Use English by default and keep a single private course repository. Branch changes for teammate review.
- Serve small precomputed JSON clips through Vite. Keep source match files local.
- Metrica uses two 20-second home-team windows ending at manually chosen shots, one in each half. Home attacks positive x before halftime and negative x afterward, verified against shot endpoints.
- In normalized Cartesian coordinates, rotate both axes for reverse attacks. Store centered meters, then project attack distance upward and positive lateral distance to screen left.
- Resample to 51 normalized instants using the nearest available tracking sample. Reject missing stretches longer than one second. Use the median longitudinal position in the window and minimum within-group squared error over contiguous partitions. Prefer at least two players in each line, and exclude the goalkeeper. Keep membership fixed and order each polyline laterally at draw time.

