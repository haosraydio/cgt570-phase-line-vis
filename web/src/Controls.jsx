import React from "react";

export default function Controls({ options, patch }) {
  const toggle = (key, label) => (
    <label key={key} className="check">
      <input
        type="checkbox"
        checked={options[key]}
        onChange={(e) => patch(key, e.target.checked)}
      />
      {label}
    </label>
  );
  function slider(label, key, min, max, step, suffix) {
    return (
      <label className="setting-slider">
        <span>{label}</span>
        <input
          type="range"
          aria-label={label}
          {...{ min, max, step }}
          value={options[key]}
          onChange={(e) => patch(key, +e.target.value)}
        />
        <output>
          {key === "heatOpacity"
            ? Math.round(options[key] * 100) + "%"
            : options[key] + suffix}
        </output>
      </label>
    );
  }
  return (
    <section className="settings" id="layers">
      <h2>Display settings</h2>
      <div className="settinggrid">
        <fieldset>
          <legend>Formation</legend>
          {toggle("formation", "Formation lines")}
          <label>
            Exposure mode
            <select
              aria-label="Exposure mode"
              value={options.exposure}
              onChange={(e) => patch("exposure", e.target.value)}
            >
              <option value="current">Current only</option>
              <option value="fade">Fade over time</option>
              <option value="persist">Persist all exposures</option>
            </select>
          </label>
          {toggle("currentOrder", "Order by current position")}
          <label>
            Lines{" "}
            <select
              aria-label="Lines"
              value={options.count}
              onChange={(e) => patch("count", +e.target.value)}
            >
              <option>3</option>
              <option>4</option>
            </select>
          </label>
          {options.exposure !== "current" &&
            slider("Spacing", "interval", 1, 16, 1, " steps")}
          {options.exposure === "fade" &&
            slider("Decay", "decay", 0, 4, 0.25, "")}
          {options.exposure === "fade" &&
            slider("History", "history", 1, 16, 1, " traces")}
        </fieldset>
        <fieldset>
          <legend>Match state</legend>
          {toggle("players", "Players")}
          {toggle("ball", "Ball")}
          {toggle("phases", "Phase bands")}
          {toggle("pressure", "Pressure proxy")}
          <label>
            Opponents{" "}
            <select
              aria-label="Opponents"
              value={options.opponent}
              onChange={(e) => patch("opponent", e.target.value)}
            >
              <option>Fade</option>
              <option>Hide</option>
            </select>
          </label>
        </fieldset>
        <fieldset>
          <legend>Clip heatmaps</legend>
          {toggle("teamHeat", "Team heatmaps")}
          {toggle("playerHeat", "Selected player heatmaps")}
          {slider("Bandwidth", "bandwidth", 1, 8, 0.5, " m")}
          {slider("Opacity", "heatOpacity", 0.1, 1, 0.05, "")}
          <div className="swatches">
            {[
              ["homeColor", "Focal team"],
              ["awayColor", "Opponent"],
            ].map(([key, name]) => (
              <label key={key}>
                {name}
                <input
                  aria-label={name + " color"}
                  type="color"
                  value={options[key]}
                  onChange={(e) => patch(key, e.target.value)}
                />
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>Clip trajectories</legend>
          {toggle("trails", "Player trajectories")}
          {toggle("selectedOnly", "Selected players only")}
          {toggle("ballTrail", "Ball trajectory")}
          {toggle("ballHighlight", "Highlight ball trail")}
          {toggle("fadeTrail", "Fade by time")}
          {slider("Stroke width", "trailWidth", 0.16, 0.96, 0.08, " m")}
        </fieldset>
      </div>
    </section>
  );
}
