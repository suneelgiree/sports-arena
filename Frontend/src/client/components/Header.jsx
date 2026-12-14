import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useNavigate, useLocation } from "react-router-dom";
import { useSelector, useDispatch } from "react-redux";
import { FaBars, FaTimes, FaChevronDown } from "react-icons/fa";
import { logout } from "../../features/user/userSlice";
import { APP_NAME } from "../../config/app";
import { IMG } from "../../config/images";

// Three main destinations only (Hick's law: fewer choices = faster decisions).
// "Find a Game" covers both the challenge feed and booked games needing a team.
const NAV = [
  { to: "/arenas", label: "Arenas" },
  { to: "/feed", label: "Find a Game", also: ["/opponents"] },
  { to: "/about", label: "About" },
];

const ACCOUNT = [
  { to: "/mybooking", label: "My bookings" },
  { to: "/my-matches", label: "My matches" },
  { to: "/my-feed", label: "My challenges" },
  { to: "/UserProfile", label: "Profile" },
];

const Header = () => {
  const [menuOpen, setMenuOpen] = useState(false); // mobile menu
  const [accountOpen, setAccountOpen] = useState(false);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const user = useSelector((state) => state.user.user);
  const accountRef = useRef(null);

  // close menus when the page changes or the user clicks elsewhere
  useEffect(() => { setMenuOpen(false); setAccountOpen(false); }, [pathname]);
  useEffect(() => {
    const onDoc = (e) => accountRef.current && !accountRef.current.contains(e.target) && setAccountOpen(false);
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  const handleLogout = () => {
    dispatch(logout());
    localStorage.removeItem("token");
    navigate("/");
  };

  const isActive = (item) => pathname.startsWith(item.to) || (item.also || []).some((p) => pathname.startsWith(p));
  const linkCls = (active) =>
    `px-3 py-2 rounded-lg text-base font-medium transition-colors ${active ? "text-white bg-blue-600/25" : "text-gray-200 hover:text-white hover:bg-white/5"}`;

  return (
    <header className="sticky top-0 z-50 border-b border-slate-800 bg-slate-950/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link to="/" className="flex items-center gap-2 whitespace-nowrap text-xl sm:text-2xl font-bold text-blue-400" aria-label={`${APP_NAME} home`}>
          <img src={IMG.logo} alt="" className="h-8 w-8 sm:h-9 sm:w-9" />
          {APP_NAME}
        </Link>

        <nav className="hidden md:flex items-center gap-1" aria-label="Main">
          {NAV.map((item) => (
            <NavLink key={item.to} to={item.to} className={linkCls(isActive(item))} aria-current={isActive(item) ? "page" : undefined}>
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          {user ? (
            <div className="relative hidden md:block" ref={accountRef}>
              <button
                onClick={() => setAccountOpen((v) => !v)}
                aria-haspopup="menu"
                aria-expanded={accountOpen}
                className="flex min-h-[44px] items-center gap-2 rounded-lg px-3 text-gray-100 hover:bg-white/5"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-600 text-sm font-bold">{user.FirstName?.charAt(0)}</span>
                <span className="max-w-[120px] truncate">{user.FirstName}</span>
                <FaChevronDown className="text-xs text-gray-400" aria-hidden />
              </button>
              {accountOpen && (
                <ul role="menu" className="absolute right-0 mt-2 w-52 overflow-hidden rounded-xl border border-slate-700 bg-slate-900 py-1 shadow-2xl">
                  {ACCOUNT.map((a) => (
                    <li key={a.to} role="none">
                      <Link role="menuitem" to={a.to} className="block px-4 py-3 text-gray-100 hover:bg-blue-600/20">{a.label}</Link>
                    </li>
                  ))}
                  <li role="none" className="border-t border-slate-700">
                    <button role="menuitem" onClick={handleLogout} className="block w-full px-4 py-3 text-left text-red-300 hover:bg-red-600/10">Log out</button>
                  </li>
                </ul>
              )}
            </div>
          ) : (
            <div className="hidden md:flex items-center gap-2">
              <Link to="/login" className="btn btn--quiet btn--sm">Log in</Link>
              <Link to="/signup" className="btn btn--primary btn--sm">Sign up</Link>
            </div>
          )}

          <button
            className="md:hidden flex h-11 w-11 items-center justify-center rounded-lg text-gray-100 hover:bg-white/10"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
          >
            {menuOpen ? <FaTimes /> : <FaBars />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <div className="md:hidden border-t border-slate-800 bg-slate-950 px-4 pb-5 pt-2">
          <nav className="flex flex-col" aria-label="Mobile">
            {NAV.map((item) => (
              <Link key={item.to} to={item.to} className={`${linkCls(isActive(item))} min-h-[48px] flex items-center`}>{item.label}</Link>
            ))}
          </nav>
          <div className="mt-3 border-t border-slate-800 pt-3 flex flex-col gap-1">
            {user ? (
              <>
                <p className="px-3 pb-1 text-xs uppercase tracking-widest text-gray-400">Signed in as {user.FirstName}</p>
                {ACCOUNT.map((a) => (
                  <Link key={a.to} to={a.to} className="min-h-[48px] flex items-center px-3 rounded-lg text-gray-100 hover:bg-white/5">{a.label}</Link>
                ))}
                <button onClick={handleLogout} className="min-h-[48px] px-3 text-left rounded-lg text-red-300 hover:bg-red-600/10">Log out</button>
              </>
            ) : (
              <div className="flex gap-3 pt-1">
                <Link to="/login" className="btn btn--quiet flex-1">Log in</Link>
                <Link to="/signup" className="btn btn--primary flex-1">Sign up</Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
};

export default Header;
