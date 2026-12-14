import { useState } from "react";
import PropTypes from "prop-types";
import { useNavigate, Link } from "react-router-dom";
import { motion } from "framer-motion";
import { FaSearch } from "react-icons/fa";
import useSports from "../../config/useSports";
import { sportIcon } from "../../config/images";

// Above the fold: ONE promise, ONE search (the fastest path to a booking), ONE quiet alternative.
const Hero = ({ openChallenges = 0 }) => {
  const navigate = useNavigate();
  const sports = useSports();
  const [sport, setSport] = useState("");
  const [location, setLocation] = useState("");

  const search = (e) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (sport) params.set("sport", sport);
    if (location.trim()) params.set("location", location.trim());
    navigate(`/arenas${params.toString() ? `?${params}` : ""}`);
  };

  return (
    <section className="relative overflow-hidden bg-gradient-to-br from-blue-950 via-slate-950 to-black">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 pt-14 pb-14 sm:pt-20 sm:pb-20 grid gap-10 lg:grid-cols-2 lg:items-center">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
          <p className="eyebrow">Cricksal · Futsal · more sports coming</p>
          <h1 className="mt-3 text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-white leading-[1.1]">
            Book an arena.<br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-cyan-300">Find your next opponent.</span>
          </h1>
          <p className="mt-5 text-lg text-gray-200 max-w-xl">
            Reserve a court in seconds, then find a team to play against – all in one place.
          </p>

          <form onSubmit={search} className="mt-8 surface-pad space-y-4" role="search" aria-label="Find an arena">
            <div className="flex flex-wrap gap-2" role="group" aria-label="Sport">
              {[{ key: "", label: "Any sport" }, ...sports].map((s) => (
                <button type="button" key={s.key || "any"} onClick={() => setSport(s.key)} aria-pressed={sport === s.key} className={`tab ${sport === s.key ? "tab--on" : "tab--off"}`}>
                  {s.key && <img src={sportIcon(s.key)} alt="" className="mr-2 h-5 w-5" />}
                  {s.label}
                </button>
              ))}
            </div>
            <div className="flex flex-col sm:flex-row gap-3">
              <input className="field" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Area or city, e.g. Lalitpur" aria-label="Area or city" />
              <button type="submit" className="btn btn--primary btn--lg sm:shrink-0"><FaSearch aria-hidden /> Find arenas</button>
            </div>
          </form>

          <p className="mt-5 text-gray-300">
            Already have a team or a booking?{" "}
            <Link to="/feed" className="font-semibold text-emerald-300 hover:text-emerald-200 underline underline-offset-4">Find a game →</Link>
          </p>
        </motion.div>

        <motion.div className="relative" initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.6, delay: 0.1 }}>
          <img src="/arena.png" alt="Indoor arena with a marked playing surface" className="w-full rounded-2xl shadow-2xl shadow-blue-900/40 object-cover aspect-[4/3]" />
          {openChallenges > 0 && (
            <Link to="/feed" className="absolute -bottom-4 left-4 right-4 sm:left-auto sm:right-6 surface px-4 py-3 flex items-center gap-3 hover:border-emerald-500/60">
              <span className="relative flex h-3 w-3"><span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75 animate-ping" /><span className="relative inline-flex h-3 w-3 rounded-full bg-emerald-500" /></span>
              <span className="text-sm text-white"><b>{openChallenges}</b> team{openChallenges === 1 ? " is" : "s are"} looking for a game now</span>
            </Link>
          )}
        </motion.div>
      </div>
    </section>
  );
};

Hero.propTypes = { openChallenges: PropTypes.number };
export default Hero;
