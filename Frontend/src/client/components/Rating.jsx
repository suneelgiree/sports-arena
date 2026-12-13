import PropTypes from "prop-types";
import { FaStar } from "react-icons/fa";

// Shows the rating only when there is one. "No ratings (0 reviews)" looks like a warning
// to a new visitor, so a brand-new arena is labelled "New" instead.
const Rating = ({ avg, count }) => {
  const has = count > 0 && avg !== "No ratings" && avg !== undefined;
  if (!has) return <span className="chip chip--new">New</span>;
  return (
    <span className="inline-flex items-center gap-1 text-sm text-gray-200">
      <FaStar className="text-yellow-400" aria-hidden />
      <span className="font-semibold text-white">{avg}</span>
      <span className="text-gray-400">({count})</span>
    </span>
  );
};

Rating.propTypes = { avg: PropTypes.oneOfType([PropTypes.number, PropTypes.string]), count: PropTypes.number };
export default Rating;
