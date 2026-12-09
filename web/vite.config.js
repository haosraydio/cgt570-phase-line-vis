import { defineConfig } from "vite";
import {
  createReadStream,
  existsSync,
  readdirSync,
  readFileSync,
} from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

const root = fileURLToPath(new URL("../data/processed/", import.meta.url));
const prefix = "segments/";
const clipName =
  /^(?:sc-\d+|idsse-J03[A-Z0-9]+|metrica-\d+)(?:-[a-zA-Z0-9]+)*\.json$/;
const cardName =
  /^players\/(?:sc-\d+|idsse-J03[A-Z0-9]+|metrica-[123])\/[\w-]+\.json$/;
const recoveryName =
  /^recovery\/(?:index\.json|(?:sc-\d+|idsse-J03[A-Z0-9]+)(?:\.cards)?\.json\.gz)$/;
const statsName = /^stats\/(?:sc-\d+|idsse-J03[A-Z0-9]+|metrica-[123])\.json$/;
function processedAssets() {
  return {
    name: "processed-match-assets",
    configureServer(server) {
      server.middlewares.use("/segments", (req, res) => {
        const name = req.url.slice(1).split("?")[0];
        if (
          !(
            clipName.test(name) ||
            cardName.test(name) ||
            statsName.test(name) ||
            recoveryName.test(name)
          ) ||
          !existsSync(join(root, name))
        ) {
          res.statusCode = 404;
          res.end();
          return;
        }
        res.setHeader(
          "Content-Type",
          name.endsWith(".gz") ? "application/gzip" : "application/json",
        );
        createReadStream(join(root, name)).pipe(res);
      });
    },
    generateBundle() {
      const emit = (name) =>
        this.emitFile({
          type: "asset",
          fileName: prefix + name,
          source: readFileSync(join(root, name)),
        });
      for (const file of readdirSync(join(root, "stats"))) {
        if (statsName.test("stats/" + file)) emit("stats/" + file);
      }
      for (const file of readdirSync(join(root, "recovery"))) {
        if (recoveryName.test("recovery/" + file)) emit("recovery/" + file);
      }
      for (const file of readdirSync(join(root, "catalog"))) {
        const match = JSON.parse(
          readFileSync(join(root, "catalog", file), "utf8"),
        );
        for (const [id] of match.segments) emit(id + ".json");
        const folder = "players/" + match.key;
        if (existsSync(join(root, folder))) {
          for (const player of readdirSync(join(root, folder))) {
            const name = folder + "/" + player;
            if (cardName.test(name)) emit(name);
          }
        }
      }
    },
  };
}
export default defineConfig({
  plugins: [processedAssets()],
  build: { assetsInlineLimit: 0 },
});
