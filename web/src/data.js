import index from "../../data/processed/index.json";
const files = import.meta.glob("../../data/processed/*.json", {
  query: "?url",
  import: "default",
  eager: true,
});
export const catalog = index;
export async function readClip(id, signal) {
  const response = await fetch(files["../../data/processed/" + id + ".json"], {
    signal,
  });
  if (!response.ok) throw Error("Could not open the selected clip.");
  return response.json();
}
export const clock = (t) =>
  Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");
export const palette = ["#0072B2", "#009E73", "#CC79A7", "#D55E00"];
export const colors = (k) =>
  k === 3 ? [palette[0], palette[1], palette[3]] : palette;
export const lineNames = (k) =>
  k === 3
    ? ["Defense", "Midfield", "Attack"]
    : ["Defense", "Deep midfield", "High midfield", "Attack"];
