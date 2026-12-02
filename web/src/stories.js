// Heights are distances from the focal team's own goal, using Auto 3 groups.
export const stories = [
  {
    key: "melbourne-blocks", title: "One phase, two back lines",
    takeaway: "In two medium blocks, Melbourne City’s back line averaged 56.6 m from goal before halftime and 25.5 m after it, a drop of 31.1 m.",
    source: "SkillCorner", ids: ["sc-2006229-26719", "sc-2006229-42134"],
  },
  {
    key: "bayern-halves", title: "Bayern higher in the first half",
    takeaway: "In two possessions ending in shots, Bayern’s back line averaged 21.0 m higher in the first half, while the forwards were only 7.8 m higher.",
    source: "IDSSE", ids: ["idsse-J03WMX-75094", "idsse-J03WMX-136121"],
  },
  {
    key: "fortuna-recoveries", title: "Drop or step up after recovery?",
    takeaway: "In the first five seconds, Fortuna’s back line dropped 18.5 m after the interception and advanced 13.3 m after the tackle, reaching 34.8 m above its starting height by ten seconds.",
    source: "IDSSE", recovery: true,
    ids: ["idsse-J03WOY-r-18233803500638", "idsse-J03WOY-r-18233800000088"],
  },
  {
    key: "adelaide-shape", title: "Adelaide build from deep",
    takeaway: "Across 7 build-ups and 16 medium blocks against Brisbane, Adelaide’s back line averaged 30.6 and 40.5 m from goal respectively, and the team spread out more during build-ups (19.2 vs 14.8 m compactness).",
    source: "SkillCorner", ids: ["sc-1874553-31875", "sc-1874553-39532"],
  },
];

export function storyView(story) {
  return {
    story: story.key, source: story.source, slots: story.ids.map(id => ({ id })),
    ...(story.recovery && { align: "recovery", cursor: 0.25, options: { changeSinceEvent: true } }),
  };
}
