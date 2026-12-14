import PropTypes from "prop-types";
import { IMG } from "../../config/images";

// Side panel for Login / Signup: shows what the product does instead of a random photo.
const AuthArt = ({ title, points }) => (
  <div
    className="relative hidden md:flex w-1/2 flex-col items-center justify-center gap-6 overflow-hidden bg-gradient-to-br from-blue-950 via-slate-950 to-emerald-950 p-10"
    style={{ backgroundImage: `url(${IMG.pattern})` }}
  >
    <img src={IMG.versus} alt="" className="w-72 max-w-full" />
    <h3 className="text-center text-2xl font-bold text-white">{title}</h3>
    <ul className="space-y-2 text-gray-200">
      {points.map((p) => (
        <li key={p} className="flex items-center gap-2"><span className="text-emerald-400" aria-hidden>✓</span> {p}</li>
      ))}
    </ul>
  </div>
);

AuthArt.propTypes = { title: PropTypes.string.isRequired, points: PropTypes.arrayOf(PropTypes.string).isRequired };
export default AuthArt;
