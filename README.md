# Phase Line

A Purdue CGT 570 group project for comparing short football phases. Both teams under review attack upward. Deep dive opens one pitch in Simple mode with clips aligned by elapsed seconds. Choose **Timeline → Line up by → Ball won** for SkillCorner or IDSSE to compare the five seconds before and fifteen seconds after two possession wins.

From the repository root, run `npm --prefix web ci` then `npm --prefix web run dev`. Open the local address Vite prints. The committed clips run offline after dependency installation. Build with `npm --prefix web run build`.

Use the repo `.venv` for Python. All fourteen browser suites use installed Chrome on macOS and Edge on Windows when `PLAYWRIGHT_CHANNEL` is unset. Set it to `chrome` or `msedge` to select either browser explicitly. An empty value or `chromium` uses Playwright's bundled Chromium, which must be installed with the venv's `python -m playwright install chromium`. The tests default to the production preview at `http://127.0.0.1:4173/`. See [setup and test commands for both platforms](docs/STATUS.md#run-and-validate) and the [data regeneration instructions](DATA.md).


## Playback and clip layers

Choose a team and fixture, then **Deep dive**. **Match stats** compares the home and away sides over the full fixture shown on the scoreboard. Read home on the left and away on the right. Both bars start at the centre. Percentages use a full 100% track, and other rows scale to the larger team value. Focus a label for its definition. Simple opens this card first. Open a pitch by its team header, then open **Timeline** for playback. Pro starts with the analysis panels open and stats folded. A shared link opens with its saved panel choices. Choosing Simple or Pro again restores that mode’s default panels. Open a story to start with its measured pair. Both **← Matches** and the **Phase Line** wordmark return to the directory. The reading guide opens on each new analysis visit and **?** reopens it.

**Simple** shows a pitch, a recommended comparison, playback, a live reading and three shape measurements with a trend beside each reading. **+ Add comparison** accepts the recommendation. **Pro** adds recommendations grouped by same match, same team and other matches, frame stepping, playback speeds from 0.25× to 4×, event marks, paired metric curves and display controls. Use **Browse all matches** in either mode to search fixtures and filter clips by competition, focal team or phase type. Open either pitch and use **Change clip** to replace it independently. The header identifies the team, phase, half, clock and duration. Pitch A supplies the scoreboard and full-match stats. Each pitch keeps its own match and source when you share the URL. Click **×** on a pitch to keep the other clip. The mode switch preserves the selection and cursor. Shared links carry the mode, and the browser remembers the last choice.

**Phase start** compares elapsed seconds. A shorter clip stops at its end. **Ball won** aligns windows at the recorded possession win. **% of clip** in Pro compares progress through each clip. Read each lane by its crest and A/B color chip. The filled band follows the ball toward or away from the attacking goal. The playhead shows the current time in the selected alignment. Focus **Play** and press Space to play or pause. In Pro, the event key identifies each marker shape. Hover over a marker for its event and match time. The longest back-line step is inferred from tracking. Move over a Pro metric chart to inspect that instant on both pitches. Solid and dashed traces identify A and B when both pitches follow the same team.

Click a shirt or choose a name in the pitch’s player picker to open its card. The picker shows the selected player. Choose **Clear selection**, press Escape or click the same shirt again to deselect. **Isolate** focuses the pitch on that player. Distance and sprints can be read to the cursor or across the full match. Pro offers team and player heatmaps, growing trajectories, exposure controls, team colors and manual formation templates under **Display settings**. Simple renders the default display and preserves Pro preferences.

**Est. shape** gives the closest standard formation over the full clip. **Unresolved** indicates insufficient coverage or a tie. [Method and limits](docs/DECISIONS.md#estimated-clip-formation)

The [workspace information architecture](docs/DESIGN.md) describes the directory, scoreboard, analysis controls and disclosure hierarchy. The [pixel audit](docs/PIXEL_AUDIT.md) records the dimensions and keyboard and pointer checks for the classroom release.

## Deployment

The [classroom site](https://cgt570-phase-line.raydiohaus.chatgpt.site/) is hosted on ChatGPT Sites. Anyone with the link can open it. Source releases require private GitHub visibility. Production releases are manual.

1. From a clean checkout of `main`, run `npm --prefix web ci` and `npm --prefix web run build`. Vite copies the tracked processed data and logos into `web/dist/`.
2. Open the existing Phase Line project in Sites. In its publishing checkout, replace `dist/` with the contents of `web/dist/` and keep [the hosting manifest](web/.openai/hosting.json) at `.openai/hosting.json`. Only the built files and manifest belong in that checkout.
3. Save a new version, publish it with public-link access, and open the classroom URL in a signed-out browser. Choose a team, open **Deep dive**, press **Play**, then choose **Ball won** in the timeline to check the deployed data.
