import React from "react";

export default function Controls({
  options,
  patch,
  reset,
  groupControls,
  recovery,
}) {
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
  function slider(label, key, min, max, step, suffix, disabled = false) {
    return (
      <label className="setting-slider">
        <span>{label}</span>
        <input
          type="range"
          aria-label={label}
          disabled={disabled}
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
      <div className="settings-head">
        <h2>Display settings</h2>
        <button onClick={reset}>Reset settings</button>
      </div>
      <div className="settinggrid">
        <fieldset>
          <legend>Lines</legend>
          {toggle("formation", "Formation lines")}
          {toggle("currentOrder", "Order by current position")}
          <label>
            Auto lines{" "}
            <select
              aria-label="Lines"
              value={options.count}
              onChange={(e) => patch("count", +e.target.value)}
            >
              <option>3</option>
              <option>4</option>
            </select>
          </label>
          <div className="group-controls">{groupControls}</div>
          {recovery && toggle("changeSinceEvent", "Change since event")}
        </fieldset>
        <fieldset>
          <legend>Exposure</legend>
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
          {slider(
            "Spacing",
            "interval",
            1,
            16,
            1,
            " steps",
            options.exposure === "current",
          )}
          {slider(
            "Decay",
            "decay",
            0,
            4,
            0.25,
            "",
            options.exposure !== "fade",
          )}
          {slider(
            "History",
            "history",
            1,
            16,
            1,
            " traces",
            options.exposure !== "fade",
          )}
        </fieldset>
        <fieldset>
          <legend>Players</legend>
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
              <option value="Fade">Subtle</option>
              <option>Emphasize</option>
              <option>Hide</option>
            </select>
          </label>
          <div className="swatches">
            {[
              ["homeColor", "Team 1"],
              ["awayColor", "Team 2"],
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
          <legend>Heatmap</legend>
          {toggle("teamHeat", "Team heatmaps")}
          {toggle("playerHeat", "Selected player heatmaps")}
          {slider("Bandwidth", "bandwidth", 1, 8, 0.5, " m")}
          {slider("Opacity", "heatOpacity", 0.1, 1, 0.05, "")}
        </fieldset>
        <fieldset>
          <legend>Trajectories</legend>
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
