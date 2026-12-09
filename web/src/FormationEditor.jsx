import {Dialog, Button, Select, SectionHeading} from "./ui";
import {Disclosure} from "./Card";
import React, { useState } from "react";
import { formationCounts, templates } from "./formations";
import { lineNames } from "./data";

export default function FormationEditor({
  side,
  clip,
  config,
  change,
  close,
  onMatches,
}) {
  const mode = config?.mode || "auto";
  const members = clip.groups.flat();
  const total = clip.lines[3].flat().length;
  const sizes = clip.groups.map((group) => group.length).join("-");
  const [draft, setDraft] = useState(config?.pattern || sizes);
  const [error, setError] = useState("");
  function selectMode(value) {
    setError("");
    if (value === "custom") {
      const pattern = formationCounts(sizes, total) ? sizes : "4-3-3";
      setDraft(pattern);
      change({ mode: value, pattern });
    } else change(value === "auto" ? undefined : { mode: value });
  }
  function apply(e) {
    e.preventDefault();
    const counts = formationCounts(draft, total);
    if (!counts) {
      setError(`Use 2–5 positive counts totaling ${total}.`);
      return;
    }
    setError("");
    const pattern = counts.join("-");
    setDraft(pattern);
    change({ mode: "custom", pattern });
  }
  function exchange(a, b) {
    const order = members.map((i) => (i === a ? b : i === b ? a : i));
    change({ ...config, order });
  }
  const identity = (i) =>
    "#" + clip.players[i].no + " " + (clip.players[i].name || "");
  return (
    <Dialog
      className="formation-editor"
      aria-labelledby="group-title"
      onDismiss={close}
    >
      <div className="settings-head">
        <SectionHeading id="group-title">Pitch {side} lines</SectionHeading>
        <Button onClick={onMatches}>Matches</Button>
        <Button onClick={close}>Done</Button>
      </div>
      <label>
        Line structure
        <Select
          aria-label={"Lines " + side}
          value={mode}
          onChange={(e) => selectMode(e.target.value)}
        >
          <option value="auto">Auto (shared setting)</option>
          <option value="auto3">Auto 3</option>
          <option value="auto4">Auto 4</option>
          {templates.map((t) => (
            <option key={t}>{t}</option>
          ))}
          <option value="custom">Custom</option>
        </Select>
      </label>
      <p role="status">
        {clip.groupNote ||
          "Auto groups use median outfield depth across the clip."}
      </p>
      {mode === "custom" && (
        <>
          <form onSubmit={apply}>
            <label>
              Line sizes
              <input
                aria-label="Line sizes"
                value={draft}
                maxLength={24}
                onChange={(e) => {
                  setDraft(e.target.value);
                  setError("");
                }}
                aria-invalid={Boolean(error)}
                aria-describedby="size-hint"
              />
            </label>
            <Button type="submit">Apply</Button>
          </form>
          <p id="size-hint" role={error ? "alert" : undefined}>
            {error || `${total} outfield players · deepest line first`}
          </p>
        </>
      )}
      {clip.grouped && (
        <Disclosure title="Player assignments" initialOpen={false}>
          {clip.groups.map((group, k) => (
            <section key={k}>
              <h3>{lineNames(clip.groups.length)[k]}</h3>
              {group.map((i) => (
                <div className="assignment" key={i}>
                  <span>{identity(i)}</span>
                  {mode === "custom" && (
                    <Select
                      aria-label={"Swap " + identity(i).trim()}
                      value=""
                      onChange={(e) => exchange(i, Number(e.target.value))}
                    >
                      <option value="" disabled>
                        Swap with…
                      </option>
                      {clip.groups.map(
                        (others, n) =>
                          n !== k && (
                            <optgroup
                              key={n}
                              label={lineNames(clip.groups.length)[n]}
                            >
                              {others.map((j) => (
                                <option key={j} value={j}>
                                  {identity(j)}
                                </option>
                              ))}
                            </optgroup>
                          ),
                      )}
                    </Select>
                  )}
                </div>
              ))}
            </section>
          ))}
        </Disclosure>
      )}
    </Dialog>
  );
}
