export const APP_NAME = "Sports Arena";
// Contact details shown in the footer – change them here only
export const SUPPORT_EMAIL = "suneelgiri641@gmail.com";
export const SUPPORT_PHONE = "9849042183"; // as dialled inside Nepal
export const SUPPORT_PHONE_DISPLAY = "+977 984-904-2183";
export const SUPPORT_ADDRESS = ["Balkumari, Lalitpur", "Nepal"];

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
  { key: "loser_pays", label: "Loser pays the court fee" },
  { key: "host_pays", label: "Host pays the full fee" },
];

export const MONEY_NOTE = "Payment is settled directly between the two teams – this app does not handle money.";

// One-sentence explanation of who pays what
export const costTerms = (key, fee = 0) => {
  const f = Math.round(fee);
  if (key === "loser_pays") return `The losing team pays the whole court fee (Rs ${f}). A draw splits it (Rs ${Math.round(f / 2)} each).`;
  if (key === "host_pays") return "The host pays the full court fee.";
  return `Each team pays half of the court fee (Rs ${Math.round(f / 2)}).`;
};

export const OUTCOME_LABEL = { host_won: "Host team won", opponent_won: "Opponent team won", draw: "Draw" };

export const labelOf = (list, key) => list.find((i) => i.key === key)?.label || key;

// Google Maps link for a feed post's venue (pin if there is one, otherwise a text search)
export const mapsUrl = (venue, location) =>
  location
    ? `https://www.google.com/maps?q=${location.lat},${location.lng}`
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([venue?.name, venue?.address].filter(Boolean).join(" "))}`;
