import React from "react";

export default function Controls({ options, patch }) {
  function slider(label, key, min, max, step, format) {
    return (
      <label>
        {label}
        <input
          aria-label={label}
          type="range"
          {...{ min, max, step }}
          value={options[key]}
          onChange={(e) => patch(key, +e.target.value)}
        />
        <output>{format(options[key])}</output>
      </label>
    );
  }
  return (
    <section className="settings">
      <h2>Display settings</h2>
      <div className="settinggrid">
        <fieldset>
          <legend>Formation</legend>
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
          <legend>Exposure</legend>
          {slider("Spacing", "interval", 1, 16, 1, (n) => n + " steps")}
          {slider("Decay", "decay", 0, 4, 0.25, (n) => n.toFixed(2))}
          {slider("History", "history", 1, 16, 1, (n) => n + " traces")}
        </fieldset>
        <fieldset>
          <legend>Layers</legend>
          {[
            ["players", "Players"],
            ["ball", "Ball"],
            ["phases", "Phase bands"],
            ["pressure", "Pressure proxy"],
          ].map(([key, label]) => (
            <label key={key}>
              <input
                type="checkbox"
                checked={options[key]}
                onChange={(e) => patch(key, e.target.checked)}
              />
              {label}
            </label>
          ))}
        </fieldset>
      </div>
    </section>
  );
}
