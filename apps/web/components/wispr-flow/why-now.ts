// "Why kids, why now": the only numbers on /wispr-flow that do not come from content/*.json. Each is copied from
// docs/thinking-partner/problem.md (checked 28 Nov 2026) with its source and its hedge, and lives only here.
// Not used on purpose: the "about 101 million aged 5 to 8" figure (problem.md marks it as our own unverified
// arithmetic). The ASER 2024 figure is about reading in general, not English reading.

export interface Fact {
  figure: string;
  text: string;
  source: string;
  url: string;
  how: "excerpt" | "fetched";
}

export const WHY_NOW: Fact[] = [
  {
    figure: "126.9 million",
    text: "children aged 5 to 9 in India in the 2011 Census.",
    source: "Census 2011 by age group, via CEIC",
    url: "https://ceicdata.com/en/india/census-population-by-age-group",
    how: "excerpt",
  },
  {
    figure: "23.4%",
    text: "of Class 3 children in rural government schools could read a Class 2 text in the ASER 2024 survey (27.1% across all schools). The summaries do not say in which language.",
    source: "The ASER 2024 survey (rural), via People's Archive of Rural India and ThePrint",
    url: "https://ruralindiaonline.org/en/library/resource/annual-status-of-education-report-rural-2024",
    how: "excerpt",
  },
  {
    figure: "Grade 5",
    text: "NEP 2020: the home language should be the medium of instruction until at least Grade 5, and preferably till Grade 8. English reaches these children through their home language.",
    source: "NEP 2020, as quoted in Rajya Sabha answer PQ 255, 8 Dec 2021",
    url: "https://rsdebate.nic.in/bitstream/123456789/722179/1/PQ_255_08122021_U1123_p124_p124.pdf",
    how: "excerpt",
  },
];

/** Wispr Flow's own terms on children (checked 30 Nov 2026 by the docs lane; docs/LOOKUPS.md). */
export const FLOW_TERMS = {
  text: "Today Flow's terms keep children off their own accounts: the consumer terms set a minimum age of 13 in the US and 16 elsewhere, and the business agreement excludes children under 13. So Learner Mode is built for a child's profile that sits under a parent's account, a change Flow would make to its terms.",
  sources: [
    { label: "Wispr Flow terms", url: "https://wisprflow.ai/terms" },
    { label: "Wispr Flow MSA", url: "https://wisprflow.ai/legal/msa" },
    { label: "Wispr Flow data controls", url: "https://wisprflow.ai/data-controls" },
  ],
};
