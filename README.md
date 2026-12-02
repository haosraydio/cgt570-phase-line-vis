# Phase Line

A Purdue CGT 570 group project for comparing short football phases. Both teams under review attack upward. The shared clock defaults to percentage of phase duration. Choose **Align → Recovery** for SkillCorner or IDSSE to compare the five seconds before and fifteen seconds after two possession wins.

From the repository root, run `npm --prefix web ci` then `npm --prefix web run dev`. Open the local address Vite prints. The committed clips run offline after dependency installation. Build with `npm --prefix web run build`.

Use the repo `.venv` for Python. All nine browser tests use installed Chrome on macOS and Edge on Windows when `PLAYWRIGHT_CHANNEL` is unset. Set it to `chrome` or `msedge` to select either browser explicitly. An empty value or `chromium` uses Playwright's bundled Chromium, which must be installed with the venv's `python -m playwright install chromium`. The tests default to the production preview at `http://127.0.0.1:4173/`. See [setup and test commands for both platforms](docs/STATUS.md#run-and-validate) and the [data regeneration instructions](DATA.md).


## Playback and clip layers

Use Play and the speed selector for 0.5×, 1× or 2× playback. Drag either phase band, a metric chart or the shared slider to pause and inspect a time. Player and ball trajectories are on by default. They grow from the clip start to the cursor, including from −5 s in recovery mode. Scrubbing backward shortens them. **Fade by time** uses the shared fade time and minimum opacity. Team and selected-player heatmaps accumulate time spent in each pitch cell from the same start through the cursor. Click a player and choose **Map this player** or **Trace this player** to isolate their clip activity. The card's To cursor and Full match measures retain their own scopes.

## Browse the matches

The catalog covers 20 SkillCorner A-League matches, seven IDSSE matches across the Bundesliga and Bundesliga 2, and three Metrica sample games. Choose a team on the Matches screen, then select **Deep dive** beside a fixture. The score reads from the chosen team’s perspective. The suggested pair favors the same phase label across halves and always stays within the selected fixture. Use **Matches** in the analysis header to return. Shared analysis links open directly.

The five-step guide appears on each Deep dive and when opening a shared analysis link. Use the arrows or Next to move through it, Escape or Skip to dismiss it, and **?** to reopen it.

Within analysis, choose a source, then a match or **All matches**. Each pitch has its own team, half and segment-type filters. Match and clip counts reflect the filters. Each selected clip loads on demand.

In **Display settings → Lines**, use A or B to choose a grouping for that pitch. Auto uses the existing three- or four-line partition. The 13 templates and Custom group outfielders by depth at the original clip start. Enter counts such as `4-2-3-1` from deepest to highest. Under Custom, **Player assignments** lets you exchange two players while keeping the counts. A shared URL restores both groupings.

On both pitches and in the legend, blue marks defense, ochre midfield and red attack. Four-line groupings add purple for high midfield. Team-colored jerseys identify the players on each line. Formation lines keep their starting left-to-right order. Turn on **Order by current position** to inspect the alternative drawing. Exposure **Spacing** defaults to 0.5 seconds on each pitch in both alignment modes. **Fade over time** keeps every trace by default. **Fade time** halves the opacity above the minimum every 3 seconds. Adjust **Min. opacity** (initially 14%) to keep older lines legible. Set **History** to 1–60 recent traces or move it to **All**. **Persist all exposures** always draws the full history through the cursor.

Jerseys, panel keys, heatmaps, trajectories and player cards use club colors. Light or similar colors switch to a readable alternative on the green pitch. Metrica teams use neutral grays. In **Display settings → Players**, select the pitch and edit **Home** or **Away**. A shared club keeps its color across pitches. Shared links remember manual choices, and **Reset settings** restores automatic colors.

Use **Swap A/B** to exchange the complete panel selections or **Same match, other half** to find a counterpart for A. Copy the browser address to share the paused view. Numbered jerseys use the team colors in each panel key. Click a player to follow their line across the pitch, charts and card.

With focus outside a form control, Space plays or pauses, the arrow keys step left or right, brackets change playback speed, and 1 or 2 selects the pitch count. Escape closes a player card.

## Reading a comparison

Start with one of the four Stories above Matches to open a measured example. The guide explains the pitch orientation, shared clock, earlier line shapes, charts and player card. Hover over a measure or display control for its definition. Share the analysis URL to preserve the story and playback position.

**Est. shape** above each pitch gives the closest standard formation over the full clip. **Unresolved** means the tracking did not support a unique estimate. Use **Edit lines** to explore another grouping. [Method and limits](docs/DECISIONS.md#estimated-clip-formation)

## Suggested first comparison

Choose FC Bayern München and open Deep dive against 1. FC Köln to compare the two shot possessions. Click Midfield, brush a metric plot, then click a player on either pitch. Switch the card from To cursor to Full match. Select SkillCorner to compare teams within a game or across two A-League matches. Phase bands, named player markers and the source label distinguish the evidence in each view.

The [report and illustrated cases](docs/REPORT.md), [walkthrough](docs/WALKTHROUGH.md), [method decisions](docs/DECISIONS.md) and [acceptance checks](docs/ACCEPTANCE.md) accompany the implementation. Data and code have separate licenses. Full-match browsing is future work.

## Deployment

The [classroom site](https://cgt570-phase-line.raydiohaus.chatgpt.site/) is hosted on ChatGPT Sites. Anyone with the link can open it. The GitHub repository is private. Production releases are manual.

1. From a clean checkout of `main`, run `npm --prefix web ci` and `npm --prefix web run build`. Vite copies the tracked processed data and logos into `web/dist/`.
2. Open the existing Phase Line project in Sites. In its publishing checkout, replace `dist/` with the contents of `web/dist/` and keep [the hosting manifest](web/.openai/hosting.json) at `.openai/hosting.json`. Only the built files and manifest belong in that checkout.
3. Save a new version, publish it with public-link access, and open the classroom URL in a signed-out browser. Choose a team, open **Deep dive**, press **Play**, then switch **Align** to **Recovery** to check the deployed data.
