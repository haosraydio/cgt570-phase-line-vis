# Phase Line workspace

## Information architecture

The directory supports finding a match. Stories share one dismissible region above the team directory because they offer another way into the same analysis. On desktop the team list and its fixtures sit in adjacent columns. On a phone the team selector precedes its fixtures.

| Priority | Information | Placement and relationship |
| --- | --- | --- |
| Primary | Match identity | A dedicated scoreboard identifies pitch A’s fixture. Home and away flank the score, with competition and date on the same masthead. Navigation, mode and help occupy a separate utility row. |
| Primary | Full-match comparison | Match stats sits between the scoreboard and pitch grid. Home is left and away is right, even when pitch A follows the away side. Each row places its label between tabular values and uses the same two team colors below. The wider part of the bar represents the larger share of that row’s total. |
| Primary | Spatial view | Pitches A and B share equal columns and a common grid for team, clock, shape, field and symbols. A line and marker legend belongs to each pitch, using the same depth colors on both fields. Narrow screens retain the two-column comparison. |
| Primary | Playback and time | A single Timeline card contains transport, time alignment, the clip lanes and their shared scrubber. The crest and A/B chip identify each lane. Ball progression has a saturated fill and darker outline. Marker shapes match the event key, and the playhead carries the time in the units of the active alignment. |
| Secondary | Comparison setup | The vacant pitch position previews a comparison. It reserves the full pitch height and centers one recommendation over a faint field outline. Its chooser groups suggestions by relationship to A, then opens the full match catalog in the same dialog. Each suggestion is one keyboard-focusable row with a crest and a short reason for the pairing. The invitation underneath is hidden while the modal is open. |
| Secondary | Measurements | A shared Shape metrics card follows the timeline. Simple pairs three current readings with trend lines. Pro adds a fourth metric, labeled shared time axes and a shaded difference between the clips. Distinct strokes identify A and B even when they use the same club color. |
| Tertiary | Display configuration | Pro groups clip selection, formation, exposure, layers and colors under Display settings. Each disclosure uses the same heading and keyboard behavior. Settings occupy 40 px rows inside tinted sections with 16 px padding. Each section aligns its controls on one rail, including team color swatches, and gives sliders equal width. The sections form two independent columns when space allows. Clip boundaries replace the player picker while editing on its pitch. |
| Tertiary | Help and metadata | The guide stays with the mode switch. Event provenance belongs to its marker, pitch provenance to its field, and metric definitions to their readings. |

Proximity connects controls with their effects. Common regions separate selecting clips, reading the field, moving time and measuring shape. Similar placement, lettering, color and stroke carry the same clip identity across these regions. Simple and Pro share their pitch geometry.

The page preloads Inter and Geist Mono. If a face misses first paint, the browser can retain its fallback for that visit. The tutorial positions itself against the visible target and controls scroll restoration while open. Both choices keep a shared link stable on a cold connection.

## Match stats and panel defaults

Simple opens Match stats and folds the pitches, Timeline, Shape metrics and Display settings. Pro opens the analysis panels and folds Match stats. Manual choices take precedence in either mode. The optional `panels` URL parameter contains only explicit choices. The directory starts a fresh analysis visit. A missing stats pack leaves a quiet message and opens the first pitch by default.

Stats use the fixture on the scoreboard throughout scrubbing, recovery alignment and cross-match comparison. Adding B keeps A’s figures. Removing A promotes B’s fixture and its stats. The card reserves the row heights while its file loads. Zero against zero has an unfilled track because neither side has a share. A tooltip on each label gives the definition and identifies the published or computed method.

## Borrowed patterns

| Reference | Decision in Phase Line |
| --- | --- |
| [Apple HIG layout](https://developer.apple.com/design/human-interface-guidelines/layout) and [Atlassian spacing](https://atlassian.design/foundations/spacing/) | One leading edge connects the clip identity, field and key. Small gaps connect labels with their values; 24 px separates tasks. |
| [Material segmented buttons](https://developer.android.com/develop/ui/compose/components/segmented-button) | Simple/Pro and time alignment present mutually exclusive choices together, with a visible selected state. |
| [Carbon accordion](https://carbondesignsystem.com/components/accordion/usage/) and [shadcn accordion](https://ui.shadcn.com/docs/components/radix/accordion) | A whole heading opens its section. The chevron stays at the trailing edge, settings expand vertically, and dismissal has a separate target. A pitch uses its team identity as the disclosure heading. |
| [Radix Accordion](https://www.radix-ui.com/primitives/docs/components/accordion), [Dialog](https://www.radix-ui.com/primitives/docs/components/dialog), [Select](https://www.radix-ui.com/primitives/docs/components/select), [Tabs](https://www.radix-ui.com/primitives/docs/components/tabs) and [Tooltip](https://www.radix-ui.com/primitives/docs/components/tooltip) | Shared primitives provide disclosure state, keyboard tabs and focus-triggered explanations. The clip browser uses a native modal dialog with focus restoration. The tutorial uses the browser’s modeless top layer. Selects use a styled HTML picker where supported and a Radix listbox elsewhere. |
| [Primer PageHeader](https://primer.style/product/components/page-header/guidelines/) and [Linear’s header redesign](https://linear.app/now/how-we-redesigned-the-linear-ui) | The 48 px navigation row groups Matches and the wordmark on the left, with mode and help on the right. All five interactive targets have the same 32 px height. |
| [Opta match centre](https://theanalyst.com/articles/chelsea-vs-liverpool-stats-premier-league-live) | The fixture result introduces the analysis. Club crests, names and score form one line, with the competition and match date directly underneath. |
| [Primer ActionList](https://primer.style/product/components/action-list/) | Each club has one selectable row, a leading crest, a quiet league heading and a selected-row tint. The directory uses page scrolling. |
| [The Athletic’s Chalk design system](https://mattnoe.com/work/ta-product-design) | Shared controls use the same typography and spacing on the home page, in analysis and in dialogs. The browser audit checks the resulting pixels across all three surfaces. |
| [Geist typography](https://vercel.com/geist/typography) | Type roles combine size, weight and leading. Inter serves interface text and tabular data, with Geist Mono reserved for compact numeric readouts. |
| [FotMob match centre](https://www.fotmob.com/matches/1-fc-koln-vs-bayern-munchen/2ue2rs) and [The Athletic’s match dashboards](https://johnspacemuller.substack.com/p/premier-league-match-dashboards) | Keep teams, result and date together for a quick score check. Place formation with the team on its pitch. The score is centered between equally weighted club columns. A single rule below the 56 px match bar separates it from the pitches. The tabular score uses 20 px semibold type between the 16 px medium club names. |
| [Opta match momentum](https://theanalyst.com/articles/what-is-match-momentum) and [StatsBomb IQ freeze-frame viewer](https://blogarchive.statsbomb.com/news/statsbomb-360-freeze-frame-viewer-a-new-release-in-statsbomb-iq/) | Put event markers on the time profile and connect a selected instant with its spatial evidence. The Phase Line band measures tracked ball progression toward goal. |
| [Carbon chart axes and labels](https://carbondesignsystem.com/data-visualization/axes-and-labels/) | Readings retain units, comparisons share time ticks, and gaps in observation break the plotted series. Simple shows a trend beside each current measurement. |
