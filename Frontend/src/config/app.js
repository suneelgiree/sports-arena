export const APP_NAME = "Sports Arena";
export const SUPPORT_EMAIL = "book.at.sportsarena@gmail.com";

// Used until /api/sports has answered (and if it ever fails)
export const FALLBACK_SPORTS = [
  { key: "cricksal", label: "Cricksal", defaultTeamSize: 6 },
  { key: "futsal", label: "Futsal", defaultTeamSize: 5 },
];

export const SKILL_LEVELS = [
  { key: "beginner", label: "Beginner" },
  { key: "intermediate", label: "Intermediate" },
  { key: "advanced", label: "Advanced" },
];

export const COST_SHARING = [
  { key: "split_equally", label: "Split the court fee equally" },
  { key: "host_pays", label: "Host pays the full fee" },
];

export const labelOf = (list, key) => list.find((i) => i.key === key)?.label || key;
