// All illustrations live in /public/images (see DESIGN.md). Real arena photos always win;
// these are used when a photo is missing or fails to load.
export const IMG = {
  logo: "/images/logo-mark.svg",
  sport: { futsal: "/images/sport-futsal.svg", cricksal: "/images/sport-cricksal.svg" },
  arena: { futsal: "/images/arena-futsal.svg", cricksal: "/images/arena-cricksal.svg" },
  steps: { search: "/images/step-search.svg", book: "/images/step-book.svg", play: "/images/step-play.svg" },
  empty: { search: "/images/empty-search.svg", bookings: "/images/empty-bookings.svg", games: "/images/empty-games.svg" },
  versus: "/images/versus.svg",
  owner: "/images/owner-arena.svg",
  notFound: "/images/404.svg",
  aboutHero: "/images/about-hero.svg",
  pattern: "/images/pattern-court.svg",
};

export const sportIcon = (sport) => IMG.sport[sport] || IMG.logo;
export const arenaFallback = (sport) => IMG.arena[sport] || IMG.arena.futsal;
