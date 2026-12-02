import { grass } from "./field.js";

// Display swatches keyed by the same club identifiers as the local marks.
// Candidates are ordered from primary club color to pitch-readable alternatives.
export const clubSwatches = {
  "idsse-DFL-CLU-000005": ["#991b30", "#242424"], // Nürnberg
  "idsse-DFL-CLU-000008": ["#ed1c24", "#ae1520", "#242424"], // Köln
  "idsse-DFL-CLU-00000B": ["#e32219", "#ad1619", "#171717"], // Leverkusen
  "idsse-DFL-CLU-00000G": ["#dc052d", "#0066b2", "#172b4d"], // Bayern
  "idsse-DFL-CLU-00000H": ["#653819", "#a5232d"], // St. Pauli
  "idsse-DFL-CLU-00000I": ["#d00027", "#222222"], // Kaiserslautern
  "idsse-DFL-CLU-00000P": ["#df0029", "#aa1230", "#252525"], // Düsseldorf
  "idsse-DFL-CLU-00000Q": ["#00519e", "#be202e"], // Hansa
  "idsse-DFL-CLU-00000S": ["#005ca9", "#153359"], // Bochum
  "idsse-DFL-CLU-000011": ["#da1725", "#9b1224", "#272727"], // Regensburg
  "sc-866": ["#d71920", "#182d4d"], // Adelaide
  "sc-867": ["#ffdf00", "#262626"], // Wellington
  "sc-868": ["#102447", "#28549a"], // Melbourne Victory
  "sc-869": ["#75c5f0", "#173852"], // Sydney
  "sc-870": ["#ffd200", "#142d50"], // Central Coast
  "sc-871": ["#582c83", "#ac4c13"], // Perth
  "sc-1802": ["#f58220", "#aa420d", "#252525"], // Brisbane
  "sc-1803": ["#00864e", "#00653e", "#202020"], // Western United
  "sc-1804": ["#ffffff", "#252525", "#865a24"], // Macarthur
  "sc-1805": ["#00529b", "#bd2429"], // Newcastle
  "sc-2380": ["#78bef0", "#104575"], // Melbourne City
  "sc-2902": ["#cc2027", "#241f20"], // Western Sydney
  "sc-4177": ["#0057b8", "#171b23"], // Auckland
};

const alternatives = [
  "#181818",
  "#a52e53",
  "#135c99",
  "#38653a",
  "#633589",
  "#965010",
];
function rgb(hex) {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
}
function luminance(hex) {
  const [r, g, b] = rgb(hex).map((channel) => {
    const v = channel / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function pitchContrast(color) {
  const a = luminance(grass),
    b = luminance(color);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}
function distance(a, b) {
  const right = rgb(b);
  return Math.hypot(...rgb(a).map((v, i) => v - right[i]));
}

export function fixtureColors(matches, overrides) {
  const clubs = new Map();
  for (const m of [...new Set(matches.filter(Boolean))].sort((a, b) =>
    a.key.localeCompare(b.key),
  )) {
    for (const [name, other] of [
      [m.home, m.away],
      [m.away, m.home],
    ]) {
      const id = m.teamKeys[name];
      if (!clubs.has(id))
        clubs.set(id, {
          candidates: clubSwatches[id] ?? [
            name === m.home ? "#272c31" : "#60656a",
          ],
          opponents: new Set(),
        });
      clubs.get(id).opponents.add(m.teamKeys[other]);
    }
  }
  // Honor explicit choices first. Give a club shared by both panels one color.
  const colors = { ...overrides };
  for (const [id, { candidates, opponents }] of [...clubs].sort(
    (a, b) => b[1].opponents.size - a[1].opponents.size,
  )) {
    if (colors[id]) continue;
    const others = [...opponents].map((key) => colors[key]).filter(Boolean);
    const choices = [...candidates, ...alternatives].filter(
      (c) => pitchContrast(c) >= 3,
    );
    const separation = (color) =>
      Math.min(...others.map((c) => distance(color, c)));
    colors[id] =
      choices.find((c) => separation(c) >= 95) ??
      choices.sort((a, b) => separation(b) - separation(a))[0];
  }
  return colors;
}
