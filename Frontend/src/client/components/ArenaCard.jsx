import PropTypes from "prop-types";
import { Link, useNavigate } from "react-router-dom";
import { FaMapMarkerAlt } from "react-icons/fa";
import { getImageUrl } from "../../config/api";
import SportBadge from "./SportBadge";
import Rating from "./Rating";

// ONE arena card for the whole app (Home + Find Arenas look identical on purpose).
// Order inside: picture → name → where → rating → price → action.
const ArenaCard = ({ arena }) => {
  const navigate = useNavigate();
  return (
    <article className="surface overflow-hidden flex flex-col transition hover:border-blue-500/60 hover:-translate-y-0.5" data-testid="arena-card">
      <Link to={`/arena/${arena._id}`} className="relative block aspect-[16/10] bg-slate-800" aria-label={`View ${arena.name}`}>
        {arena.images?.[0] ? (
          <img src={getImageUrl(arena.images[0])} alt={arena.name} loading="lazy" className="h-full w-full object-cover" />
        ) : (
          <div className="h-full w-full flex items-center justify-center text-gray-400 text-sm">No photo yet</div>
        )}
        <SportBadge sport={arena.sport} className="absolute top-3 left-3" />
      </Link>

      <div className="flex flex-1 flex-col p-4 gap-3">
        <div>
          <h3 className="text-lg font-semibold text-white leading-snug">
            <Link to={`/arena/${arena._id}`} className="hover:text-blue-300">{arena.name}</Link>
          </h3>
          {arena.location && (
            <p className="mt-1 flex items-center gap-1.5 text-sm text-gray-300">
              <FaMapMarkerAlt className="text-blue-400 shrink-0" aria-hidden /> {arena.location}
            </p>
          )}
        </div>

        <div className="flex items-center justify-between">
          <Rating avg={arena.avgRating} count={arena.reviewCount} />
          <p className="text-white">
            <span className="text-xl font-bold">Rs {arena.pricePerHour}</span>
            <span className="text-sm text-gray-400"> / hour</span>
          </p>
        </div>

        <div className="mt-auto flex items-center gap-2 pt-1">
          <Link to={`/arena/${arena._id}`} className="btn btn--quiet btn--sm flex-1">Details</Link>
          <button onClick={() => navigate(`/book/${arena._id}`)} className="btn btn--primary btn--sm flex-1">Book now</button>
        </div>
      </div>
    </article>
  );
};

ArenaCard.propTypes = { arena: PropTypes.object.isRequired };
export default ArenaCard;
