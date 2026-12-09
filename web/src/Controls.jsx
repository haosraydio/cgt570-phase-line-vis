import { Disclosure } from "./Card";
import { Button, Checkbox, Select, Slider } from "./ui";
import SettingRow from "./SettingRow";
import "./settings.css";
import React, { useState } from "react";

import { help } from "./help";
import { allHistory } from "./exposures";

export default function Controls({
  options,
  patch,
  reset,
  groupControls,
  recovery,
  fixtures,
  inks,
}) {
  const [colorSide, setColorSide] = useState(0);
  const side = fixtures[colorSide] ? colorSide : fixtures[0] ? 0 : 1;
  const fixture = fixtures[side];
  const fadeDisabled =
    options.exposure !== "fade" &&
    !(options.fadeTrail && (options.trails || options.ballTrail));
  const toggle = (key, label) => (
    <SettingRow
      key={key}
      htmlFor={"display-" + key}
      title={label}
      hint={help[key]}
    >
      <Checkbox
        id={"display-" + key}
        aria-label={label}
        aria-description={help[key]}
        checked={options[key]}
        onChange={(e) => patch(key, e.target.checked)}
      />
    </SettingRow>
  );
  function slider(label, key, min, max, step, suffix, disabled = false, hint) {
    hint ??= help[key];
    let display = options[key] + suffix;
    if (key === "opacityFloor" || key === "heatOpacity")
      display = Math.round(options[key] * 100) + "%";
    if (key === "history" && options[key] === allHistory) display = "All";
    return (
      <SettingRow title={label} hint={hint} htmlFor={"display-" + key}>
        <Slider
          id={"display-" + key}
          aria-label={label}
          aria-description={hint}
          aria-valuetext={display}
          disabled={disabled}
          {...{ min, max, step }}
          value={options[key]}
          onChange={(e) => patch(key, +e.target.value)}
        />
        <output htmlFor={"display-" + key}>{display}</output>
      </SettingRow>
    );
  }
  return (
    <section className="settings" id="layers">
      <div className="setting-sections">
        <div className="setting-column">
          <Disclosure
            className="settings-section"
            title="Formation grouping"
            initialOpen={false}
          >
            {toggle("formation", "Formation lines")}
            {toggle("currentOrder", "Order by current position")}
            <SettingRow
              title="Auto lines"
              htmlFor="display-count"
              hint={help.count}
            >
              <Select
                id="display-count"
                aria-label="Lines"
                title={help.count}
                aria-description={help.count}
                value={options.count}
                onChange={(e) => patch("count", +e.target.value)}
              >
                <option>3</option>
                <option>4</option>
              </Select>
            </SettingRow>
            <SettingRow title="Line assignments">{groupControls}</SettingRow>
            {recovery && toggle("changeSinceEvent", "Change since event")}
          </Disclosure>
          <Disclosure
            className="settings-section"
            title="Exposure"
            initialOpen={false}
          >
            <SettingRow
              title="Exposure mode"
              htmlFor="display-exposure"
              hint={help.exposure}
            >
              <Select
                id="display-exposure"
                aria-label="Exposure mode"
                title={help.exposure}
                aria-description={help.exposure}
                value={options.exposure}
                onChange={(e) => patch("exposure", e.target.value)}
              >
                <option value="current">Current only</option>
                <option value="fade">Fade over time</option>
                <option value="persist">Persist all exposures</option>
              </Select>
            </SettingRow>
            {slider(
              "Spacing",
              "spacingSeconds",
              0.1,
              10,
              0.1,
              " s",
              options.exposure === "current",
              "Seconds between line traces on each pitch. Smaller intervals show more intermediate shapes.",
            )}
            {slider(
              "Fade time",
              "fadeSeconds",
              0.5,
              30,
              0.5,
              " s",
              fadeDisabled,
              "Every interval halves the opacity above the minimum. Shorter times fade traces faster.",
            )}
            {slider(
              "History",
              "history",
              1,
              allHistory,
              1,
              " traces",
              options.exposure !== "fade",
              "Keep this many recent traces on each pitch, or choose All to keep every trace.",
            )}
            {slider(
              "Min. opacity",
              "opacityFloor",
              0.02,
              0.48,
              0.01,
              "",
              fadeDisabled,
              "Older traces stay at least this visible. Raise the minimum to keep earlier shapes easier to see.",
            )}
          </Disclosure>
          <Disclosure
            className="settings-section"
            title="Colors"
            initialOpen={false}
          >
            <SettingRow
              title="Team colors"
              htmlFor="display-teamColors"
              hint={help.teamColors}
            >
              <Select
                id="display-teamColors"
                aria-label="Color controls for pitch"
                title={help.teamColors}
                aria-description={help.teamColors}
                value={side}
                onChange={(e) => setColorSide(+e.target.value)}
              >
                {["A", "B"].map((letter, i) => (
                  <option key={i} value={i} disabled={!fixtures[i]}>
                    Pitch {letter}
                  </option>
                ))}
              </Select>
            </SettingRow>
            {["home", "away"].map((role) => {
              const team = fixture?.[role];
              const id = fixture?.teamKeys[team];
              const label = role === "home" ? "Home" : "Away";
              return (
                <SettingRow
                  key={role}
                  title={label}
                  htmlFor={"color-" + role}
                  hint={help.teamColors}
                >
                  <input
                    type="color"
                    id={"color-" + role}
                    aria-label={label + " color"}
                    aria-description={team + ". " + help.teamColors}
                    disabled={!id}
                    value={inks[id] ?? "#555555"}
                    onChange={(e) =>
                      patch("teamColors", {
                        ...options.teamColors,
                        [id]: e.target.value,
                      })
                    }
                  />
                  <span className="team-swatch-name">{team}</span>
                </SettingRow>
              );
            })}
          </Disclosure>
        </div>
        <div className="setting-column">
          <Disclosure
            className="settings-section"
            title="Layers"
            initialOpen={false}
          >
            {toggle("players", "Players")}
            {toggle("ball", "Ball")}
            {toggle("phases", "Phase bands")}
            {toggle("pressure", "Pressure proxy")}
            <SettingRow
              title="Opponents"
              htmlFor="display-opponent"
              hint={help.opponent}
            >
              <Select
                id="display-opponent"
                aria-label="Opponents"
                title={help.opponent}
                aria-description={help.opponent}
                value={options.opponent}
                onChange={(e) => patch("opponent", e.target.value)}
              >
                <option value="Fade">Subtle</option>
                <option>Emphasize</option>
                <option>Hide</option>
              </Select>
            </SettingRow>
          </Disclosure>
          <Disclosure
            className="settings-section"
            title="Heatmap"
            initialOpen={false}
          >
            {toggle("teamHeat", "Team heatmaps")}
            {toggle("playerHeat", "Selected player heatmaps")}
            {slider("Bandwidth", "bandwidth", 1, 8, 0.5, " m")}
            {slider("Opacity", "heatOpacity", 0.1, 1, 0.05, "")}
          </Disclosure>
          <Disclosure
            className="settings-section"
            title="Trajectories"
            initialOpen={false}
          >
            {toggle("trails", "Player trajectories")}
            {toggle("selectedOnly", "Selected players only")}
            {toggle("ballTrail", "Ball trajectory")}
            {toggle("ballHighlight", "Highlight ball trail")}
            {toggle("fadeTrail", "Fade by time")}
            {slider("Stroke width", "trailWidth", 0.16, 0.96, 0.08, " m")}
          </Disclosure>
        </div>
      </div>
      <div className="settings-head">
        <Button title={help.reset} onClick={reset}>
          Reset settings
        </Button>
      </div>
    </section>
  );
}
