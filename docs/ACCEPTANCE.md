# Acceptance record

Local verification on November 18, 2026, using Python 3.12, kloppy 3.19.1, React and Vite. All match downloads were kept under ignored data/raw/.

| Milestone | Checks exercised | Result |
| --- | --- | --- |
| M1 | Downloaded both teams and events for Metrica Game 1. Built two 20-second samples. Opened the app, measured 310 × 465 px for each dual canvas, toggled single pitch and moved the shared cursor. Checked the ignored raw path. | Passed |
| M2 | Verified LFS sizes and hashes for two A-League tracking feeds. Loaded the clips through kloppy. Selected Brisbane and Sydney in opposite panels. Observed all three phase bands, pass ticks, an end-of-possession tick, possession labels and broadcast disclosure. | Passed |
| M3 | Downloaded J03WMX and aligned the DFL event clock to the optical ball. Checked two shot endpoints and signs in opposite halves. Opened the pair and changed time and selected line. Verified four meter plots per pitch and DFL attribution. | Passed |
| M4 | Built production assets and served them locally. Clicked an actual player point and toggled both metric scopes. Used keyboard player selection on SkillCorner and Metrica. Tested four lines, opponent hide, layer toggles, exposure controls, playback, single/dual size, chart brushing, clip trimming and cross-match selection. Captured the three case figures. | Passed |
| M5 | Checked the project data holdings and section 4 admission conditions. | Skipped |

The production walkthrough ran in Edge at 1280 × 1050 and checked for horizontal overflow at 390 × 844. The desktop workflow completed without a page exception. At the first Bayern shot, #2's card showed 5.30 km, 6 sprints, 53/57 passes to the cursor and 10.70 km, 11 sprints, 68/76 passes across the match.

Run `python preprocessing/validate.py` with the project environment active. It checks every catalog record, ten outfield members per grouping, both shot endpoints, ordered samples, event bounds, detection arrays and monotone cumulative measures including heatmap cells. The shipped catalog has ten clips and 93 player-match cards.

Independent reviewer feedback and course submission requirements are pending. The repository uses a review branch. GitHub returned HTTP 403 for server-enforced branch protection under the current private-repository plan.

After pushing the feature branch, a fresh single-branch clone from GitHub passed npm ci, the Vite production build and the validator. Its production page opened all three sources and loaded player cards without a data/raw/ directory. Pull request #1 contains the milestone commits for review.
