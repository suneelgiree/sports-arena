// Single source of truth for supported sports.
// To add a new sport (e.g. basketball), add one entry here – nothing else in
// the backend has to change. The frontend reads this list from GET /api/sports.
const SPORTS = {
  cricksal: { label: "Cricksal", defaultTeamSize: 6 },
  futsal: { label: "Futsal", defaultTeamSize: 5 },
};

const SPORT_KEYS = Object.keys(SPORTS);

module.exports = { SPORTS, SPORT_KEYS };
