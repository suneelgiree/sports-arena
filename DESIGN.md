# Sports Arena – UI design guide

Every player-facing page follows these rules. Add a new page? Reuse the classes and components below
instead of inventing new styles.

## Building blocks
| Need | Use |
|---|---|
| Page shell | `page` → `page-inner` (one width, one padding) |
| Titles | `page-title`, `page-sub`, `section-title`, `eyebrow` |
| Card / panel | `surface`, `surface-pad` |
| Buttons | `btn` + `btn--primary` (blue) · `btn--game` (green) · `btn--outline` · `btn--quiet` · `btn--danger`; sizes `btn--sm` `btn--lg` `btn--block` |
| Inputs | `field`, `field-label`, `field-hint` |
| Small labels / tabs | `chip`, `chip--new`, `tab`, `tab--on`, `tab--off` |
| Components | `ArenaCard`, `Rating`, `EmptyState`, `PlayTabs`, `Stepper`, `DateStrip`, `SportBadge` |

Colour meaning: **blue** = main action · **green** = play / social actions · **amber** = urgency, distance · **red** = destructive only.
Minimum tap target 44 px. Text on dark backgrounds is never darker than `text-gray-400`.

## Why things are where they are
| Decision | Principle |
|---|---|
| Main menu has 3 items (Arenas, Find a Game, About); the logo is Home | Hick's law – fewer choices, faster decisions |
| Home order: promise → search → real proof → how it works → options → live activity → owner → final call | Attention, trust, then action (AIDA); the owner pitch sits where decided players have scrolled past |
| One search box in the hero, carried through to the results page | Shortest path to the goal; no re-typing |
| Statistics are real (`GET /api/stats`) and hidden when there is nothing to show; new arenas say **New**, not "0 reviews" | Honest social proof; no negative proof |
| At most 6 featured arenas | Choice overload |
| Arena page: identity → photos → **price + Book button (sticky)** → reviews; phone gets a bottom bar | The decision card is always in view; thumb-reach on phones |
| Booking: progress stepper, times grouped Morning / Afternoon / Evening, total shown beside the button, 3 reassurance lines under it | Goal-gradient effect, chunking, reducing risk at the moment of commitment |
| After booking: success screen with ONE strong next step – "find an opponent" | Peak-end rule – highest motivation, so suggest the next action |
| Past bookings ask for a review; empty lists always offer the next step | Close the loop; never a dead end |
| Skeleton placeholders while loading; one-time scroll animations; reduced-motion respected | Perceived speed, stability, accessibility |

## Do not
- invent numbers or claims ("500+ courts", "verified"), or show "0" as proof
- add a 4th main-menu item – put it under an existing one (tabs) instead
- use red for anything except destructive actions
