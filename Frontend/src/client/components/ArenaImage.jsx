import { useState } from "react";
import PropTypes from "prop-types";
import { getImageUrl } from "../../config/api";
import { arenaFallback } from "../../config/images";

// Shows the arena's photo; if there is none (or it fails to load) shows a court illustration
// for that sport, so there is never an empty grey box.
const ArenaImage = ({ arena, index = 0, className = "", alt, loading = "lazy" }) => {
  const [failed, setFailed] = useState(false);
  const photo = arena?.images?.[index];
  const src = photo && !failed ? getImageUrl(photo) : arenaFallback(arena?.sport);
  return <img src={src} alt={alt ?? arena?.name ?? ""} loading={loading} onError={() => setFailed(true)} className={className} />;
};

ArenaImage.propTypes = {
  arena: PropTypes.object,
  index: PropTypes.number,
  className: PropTypes.string,
  alt: PropTypes.string,
  loading: PropTypes.string,
};
export default ArenaImage;
