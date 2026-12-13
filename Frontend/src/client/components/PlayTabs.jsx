import PropTypes from "prop-types";
import { Link } from "react-router-dom";

// "Find a game" is ONE idea with two ways in. Showing them as tabs (instead of two
// separate menu items) keeps the main menu short.
const PlayTabs = ({ active }) => (
  <div className="flex flex-wrap justify-center gap-2 mb-8" role="tablist" aria-label="Find a game">
    <Link role="tab" aria-selected={active === "feed"} to="/feed" className={`tab ${active === "feed" ? "tab--on" : "tab--off"}`}>
      Open challenges
    </Link>
    <Link role="tab" aria-selected={active === "booked"} to="/opponents" className={`tab ${active === "booked" ? "tab--on" : "tab--off"}`}>
      Booked games needing a team
    </Link>
  </div>
);

PlayTabs.propTypes = { active: PropTypes.oneOf(["feed", "booked"]).isRequired };
export default PlayTabs;
