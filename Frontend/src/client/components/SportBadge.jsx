import PropTypes from "prop-types";
import useSports from "../../config/useSports";
import { labelOf } from "../../config/app";

const COLORS = {
  futsal: "bg-emerald-600/80 border-emerald-400/40",
  cricksal: "bg-blue-600/80 border-blue-400/40",
};

const SportBadge = ({ sport, className = "" }) => {
  const sports = useSports();
  if (!sport) return null;
  return (
    <span
      className={`inline-block text-xs font-semibold text-white px-3 py-1 rounded-full border ${
        COLORS[sport] || "bg-purple-600/80 border-purple-400/40"
      } ${className}`}
    >
      {labelOf(sports, sport)}
    </span>
  );
};

SportBadge.propTypes = { sport: PropTypes.string, className: PropTypes.string };
export default SportBadge;
