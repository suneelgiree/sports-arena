import PropTypes from "prop-types";
import { NavLink } from "react-router-dom";
import { FaTachometerAlt, FaFutbol, FaBook, FaStar, FaUser, FaComments, FaSignOutAlt, FaCalendarAlt, FaIdCard } from "react-icons/fa";
import { logout } from "../../features/user/userSlice";
import { useDispatch } from "react-redux";

const STATUS_BADGE = {
  approved: { text: "Verified", cls: "bg-emerald-600/30 text-emerald-300" },
  pending: { text: "In review", cls: "bg-amber-600/30 text-amber-300" },
  rejected: { text: "Action needed", cls: "bg-red-600/30 text-red-300" },
  unverified: { text: "Start here", cls: "bg-blue-600/30 text-blue-300" },
};

const ITEMS = [
  { to: "/owner", label: "Dashboard", icon: FaTachometerAlt, color: "text-blue-400", end: true, verified: true },
  { to: "/owner/verification", label: "Verification", icon: FaIdCard, color: "text-amber-400" },
  { to: "/owner/arena", label: "Arena", icon: FaFutbol, color: "text-teal-400", verified: true },
  { to: "/owner/schedule", label: "Schedule", icon: FaCalendarAlt, color: "text-cyan-400", verified: true },
  { to: "/owner/bookings", label: "Bookings", icon: FaBook, color: "text-green-400", verified: true },
  { to: "/owner/feed", label: "Challenge Feed", icon: FaComments, color: "text-emerald-400", verified: true },
  { to: "/owner/reviews", label: "Reviews", icon: FaStar, color: "text-yellow-400", verified: true },
  { to: "/owner/profile", label: "Profile", icon: FaUser, color: "text-purple-400" },
];

// Until the owner is verified only Verification and Profile are available.
const OwnerSidebar = ({ ownerStatus }) => {
  const dispatch = useDispatch();
  const approved = ownerStatus === "approved";
  const badge = STATUS_BADGE[ownerStatus] || STATUS_BADGE.unverified;

  const handleLogout = () => {
    dispatch(logout());
    localStorage.removeItem("token");
  };

  return (
    <aside className="w-64 h-screen fixed top-0 left-0 bg-black/60 backdrop-blur-lg border-r border-blue-800 shadow-2xl z-50 flex flex-col p-6 text-white overflow-y-auto">
      <h2 className="text-3xl font-bold mb-8 bg-gradient-to-r from-blue-400 to-cyan-400 bg-clip-text text-transparent">Owner Panel</h2>

      <nav className="flex-1" aria-label="Owner">
        <ul className="space-y-2">
          {ITEMS.filter((i) => approved || !i.verified).map((i) => (
            <li key={i.to}>
              <NavLink
                to={i.to}
                end={i.end}
                className={({ isActive }) => `flex min-h-[44px] items-center gap-3 px-4 py-2 rounded-lg transition ${isActive ? "bg-blue-700/40" : "hover:bg-blue-800/30"}`}
              >
                <i.icon className={i.color} aria-hidden />
                <span className="text-sm font-medium">{i.label}</span>
                {i.to === "/owner/verification" && <span className={`ml-auto rounded-full px-2 py-0.5 text-[10px] font-semibold ${badge.cls}`}>{badge.text}</span>}
              </NavLink>
            </li>
          ))}
        </ul>
        {!approved && <p className="mt-6 text-xs text-gray-400">Other tools unlock as soon as your documents are approved.</p>}
      </nav>

      <button onClick={handleLogout} className="mt-6 flex items-center justify-center gap-2 bg-gradient-to-r from-red-600 to-red-700 hover:from-red-700 hover:to-red-800 text-white px-4 py-2 rounded-lg transition shadow-md">
        <FaSignOutAlt />
        <span className="text-sm font-medium">Logout</span>
      </button>
    </aside>
  );
};

OwnerSidebar.propTypes = { ownerStatus: PropTypes.string };
export default OwnerSidebar;
