# Comparing team shape during short football phases

CGT 570 Information Visualization · Purdue · Fall 2026 · Group project report draft

## Questions and design

**RQ-D.** How can a reader compare the movement of outfield lines during two 10–30 second phases while retaining possession, event and individual context?

**RQ-I.** Which structural differences can the aligned traces reveal in these examples, and how can the reader trace a team-level observation to an individual player?

We rotate each focal team's attack upward, lock outfield membership for the source window and connect the members in their starting lateral order. A crossing can reveal a change in their relative positions. Readers can switch to current lateral order to examine the line envelope. Both canvases use one physical scale. Brushing identifies the same fraction of elapsed time in each clip. Static history preserves where the lines have been while the current, saturated lines show where they are now. The four metric plots let a reader check a visual impression in meters. Choosing a different number of lines changes the partition and can change the conclusion. Detailed definitions and thresholds are in [Decisions](DECISIONS.md).

## Related work and perceptual rationale

SoccerStories uses soccer phases and event sequences as a narrative unit. ForVizor studies how formations evolve over a match. Here the visual object is the spatial line over a deliberately short window, and the comparison unit is a pair of phases. The method supports a narrow claim about a reproducible view of a few situations. It does not estimate a coach's intended formation. [SoccerStories](https://charlesperin.net/publications/soccerstories) · [ForVizor](https://ieeexplore.ieee.org/abstract/document/8440804)

Ware's third edition motivates stable nominal colors (chapters 4–5) and grouping by connectedness and continuity (chapter 6). Static exposures retain earlier states when the reader moves their gaze between pitches (chapter 9 and chapter 11, approximately pp. 379–381). The shared cursor implements A5 brushing. G11.3 motivates simultaneous equal views. Player and line selection dims the surrounding context. A numbered solid or outlined marker distinguishes focal and opposing sides, and selecting a player highlights their formation line in the charts and legend. Opponent emphasis remains independently adjustable. Immediate time, line and exposure controls implement A9. In Gleicher et al.'s terms, space juxtaposes the clips and superposition encodes time within each pitch. The small plots supply a quantitative check where traces overlap. [Visual Comparison for Information Visualization](https://graphics.cs.wisc.edu/Papers/2011/GAWJHR11/)

## Case 1 · Bayern across halves

Select IDSSE and the default pair for Köln–Bayern. A begins at H1 42:54 and spans 30.00 s. B begins at H2 68:52 and spans 12.32 s. Both end at a synchronized shot in live Bayern possession. At the end of A the deepest line averages **76.3 m** from its own goal, with **10.7 m** to midfield. In B it ends at **49.8 m**, with **23.6 m** to midfield. The shorter second sequence finishes with the deepest line farther behind the next group. The pitch pair retains the earlier positions while the reader checks the final gaps. The start locations do not support labeling both plays as rear-third buildups.

![Bayern shot possessions in the first and second halves with four meter-based plots under each pitch](figures/bayern-halves.png)

Click Bayern #2, Dayot Upamecano, in A at the end. The card records 53 completed passes from 57 attempts by this instant, and 68 from 76 by the end of his match. The scope switch links a player on a visible line to his recorded activity. The cumulative measure alone cannot explain the change in team spacing. Official optical source provided by DFL, processed from IDSSE under CC BY 4.0. [Bassek et al.](https://www.nature.com/articles/s41597-025-04505-y)

## Case 2 · Same match, different teams

Select SkillCorner. Choose Brisbane's H1 17:22 BUILD UP–FINISH clip and Perth's H1 25:03 clip from the same match. Each goes through the provider's BUILD UP, CREATE and FINISH labels without a phase-boundary turnover. For Brisbane the deep line narrows from **30.4 to 12.6 m** over 20.8 s. Perth's deep line widens from **26.0 to 38.4 m** over 18.3 s. Both end at similar mean heights, 55.1 and 53.0 m. Looking only at the final height would miss the opposite changes in lateral span. The width curves preserve that distinction while the reader inspects the field. Dashed marker borders flag extrapolated player positions.

![Brisbane and Perth buildup chains and their line-width histories](figures/aleague-same-match.png)

## Case 3 · Across A-League matches

Keep Brisbane in A. Set B to Sydney–Adelaide and Sydney's H1 12:28 clip. The sequences share the three provider labels and the broadcast tracking method. At halfway the deepest lines are at **26.8 and 26.0 m**. Their widths differ at that instant, **24.4 and 13.6 m**, but converge toward **12.6 and 11.2 m** at the end. Brushing shows when the near-equal heights coexist with different widths. Linear alignment matches elapsed fractions. Consult the band boundaries to check whether a given fraction also represents the same provider phase.

![Brisbane and Sydney compared across two A-League matches](figures/aleague-cross-match.png)

## Following a player through the selected clip

For the first Bayern case, choose #2 and use **Map this player** and **Trace this player**. His blue path crosses the midfield line and finishes alongside the deep line. The colored density field accumulates time spent near each location within the 30-second window. The independently highlighted purple path follows the ball. The layers retain the formation lines as spatial context. Compare bandwidth settings before interpreting a broad patch as a wide running corridor.

![Upamecano's clip density and trajectory with the ball path highlighted in purple](figures/player-layers.png)

## Interpretation, evaluation and limits

These three cases demonstrate how to locate and describe differences, including comparisons that agree on height and differ on width. They do not establish typical team styles or a measured advantage over animation. The evaluation uses a reproducible implementation walkthrough and a task sheet for a football-familiar reviewer. No independent participant feedback has been collected. [Walkthrough](WALKTHROUGH.md) · [Acceptance record](ACCEPTANCE.md)

The examples preserve provider differences. Optical and extrapolated broadcast positions have different error characteristics. Short-window clusters depend on who is present and on the line count. Ball proximity can misidentify a carrier during a pass. The pressure layer is geometric. Event-touch conventions vary by provider. Filtering and downsampling affect distances and especially peaks. Each card reports estimates from the available observations.

This group course project uses released tracking and events. The separate degree project concerns defense reconstructed from video and video/2D evaluation. The course code, data handling and evaluation remain separate. Future work includes event-landmark alignment, arbitrary full-match browsing and independent walkthrough feedback. The optional World Cup gate is recorded in [Decisions](DECISIONS.md).
