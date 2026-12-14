import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import axios from "axios";
import { motion } from "framer-motion";
import { format } from "date-fns";
import { API_BASE_URL } from "../../config/api";
import Hero from "../components/Hero";
import Footer from "../components/Footer";
import ArenaCard from "../components/ArenaCard";
import SportBadge from "../components/SportBadge";
import { IMG, sportIcon } from "../../config/images";

const FEATURED_MAX = 6; // more than ~6 options at once makes people choose less, not more

const reveal = {
  initial: { opacity: 0, y: 24 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: "-60px" },
  transition: { duration: 0.5 },
};

const STEPS = [
  { n: "1", img: IMG.steps.search, title: "Pick an arena", text: "Search by sport and area. See real prices and photos before you decide." },
  { n: "2", img: IMG.steps.book, title: "Choose a time", text: "Select a day and a free hour. Your slot is confirmed instantly." },
  { n: "3", img: IMG.steps.play, title: "Find your opponent", text: "Post your booking or a challenge and let teams near you say yes." },
];

const Home = () => {
  const navigate = useNavigate();
  const [arenas, setArenas] = useState([]);
  const [stats, setStats] = useState(null);
  const [challenges, setChallenges] = useState([]);

  useEffect(() => {
    axios.get(`${API_BASE_URL}/api/arena`).then((r) => setArenas(r.data.arenas)).catch(() => {});
    axios.get(`${API_BASE_URL}/api/stats`).then((r) => setStats(r.data)).catch(() => {});
    axios.get(`${API_BASE_URL}/api/feed`, { params: { limit: 3 } }).then((r) => setChallenges(r.data.posts)).catch(() => {});
  }, []);

  // Social proof is only shown when it is REAL and worth showing.
  const proof = stats
    ? [
        { n: stats.arenas, label: stats.arenas === 1 ? "arena listed" : "arenas listed" },
        { n: stats.players, label: stats.players === 1 ? "player" : "players" },
        { n: stats.bookings, label: stats.bookings === 1 ? "game booked" : "games booked" },
        { n: stats.openChallenges, label: stats.openChallenges === 1 ? "open challenge" : "open challenges" },
      ].filter((x) => x.n > 0)
    : [];

  const featured = arenas.slice(0, FEATURED_MAX);

  return (
    <div className="bg-black">
      <Hero openChallenges={stats?.openChallenges || 0} />

      {/* 1 · Trust: real numbers when we have them, plain promises when we do not */}
      <section aria-label="Why Sports Arena" className="border-y border-slate-800 bg-slate-950">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-6 flex flex-wrap items-center justify-center gap-x-10 gap-y-3 text-center">
          {proof.length >= 2
            ? proof.map((p) => (
                <p key={p.label} className="text-gray-300"><span className="text-2xl font-bold text-white">{p.n}</span> {p.label}</p>
              ))
            : ["Instant booking", "Cancel any time before your game", "Teams to play against"].map((t) => (
                <p key={t} className="text-gray-200 font-medium">✓ {t}</p>
              ))}
        </div>
      </section>

      {/* 2 · How it works: removes the fear of "what happens next?" */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6 py-16">
        <motion.div {...reveal} className="text-center">
          <p className="eyebrow">How it works</p>
          <h2 className="section-title mt-2">From search to game in three steps</h2>
        </motion.div>
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {STEPS.map((s, i) => (
            <motion.div key={s.n} {...reveal} transition={{ duration: 0.5, delay: i * 0.1 }} className="surface-pad">
              <img src={s.img} alt="" className="mx-auto h-28 w-28" loading="lazy" />
              <h3 className="mt-4 text-lg font-semibold text-white"><span className="text-emerald-400">{s.n}.</span> {s.title}</h3>
              <p className="mt-1 text-gray-300">{s.text}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* 3 · Options: a short, scannable list – never a wall */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6 pb-16">
        <motion.div {...reveal} className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow">Arenas</p>
            <h2 className="section-title mt-2">Popular arenas</h2>
          </div>
          <Link to="/arenas" className="btn btn--outline btn--sm">View all arenas →</Link>
        </motion.div>
        {featured.length > 0 ? (
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((a) => <motion.div key={a._id} {...reveal}><ArenaCard arena={a} /></motion.div>)}
          </div>
        ) : (
          <div className="mt-8 surface-pad text-center text-gray-300">
            Arenas are being added. <Link to="/signup" className="text-blue-300 underline">Own one? List it here.</Link>
          </div>
        )}
      </section>

      {/* 4 · It is alive: real people, right now (social proof + gentle urgency) */}
      <section className="bg-slate-950 border-y border-slate-800">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-16">
          <motion.div {...reveal} className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="eyebrow">Challenge feed</p>
              <h2 className="section-title mt-2">Teams looking for a game right now</h2>
            </div>
            <Link to="/feed" className="btn btn--game btn--sm">See all challenges →</Link>
          </motion.div>
          {challenges.length > 0 ? (
            <div className="mt-8 grid gap-5 md:grid-cols-3">
              {challenges.map((c) => (
                <motion.article key={c._id} {...reveal} className="surface-pad flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <p className="flex items-center gap-2 font-semibold text-white"><img src={sportIcon(c.sport)} alt="" className="h-6 w-6" />{c.teamName}</p>
                    <SportBadge sport={c.sport} />
                  </div>
                  <p className="text-gray-200">📍 {c.venue.name}</p>
                  <p className="text-sm text-emerald-300">{c.playAt ? `🗓 ${format(new Date(c.playAt), "EEE d MMM, h:mm a")}` : "Flexible time"}</p>
                  <button onClick={() => navigate("/feed")} className="btn btn--game btn--sm mt-auto">⚔️ Accept challenge</button>
                </motion.article>
              ))}
            </div>
          ) : (
            <div className="mt-8 surface-pad text-center">
              <p className="text-white font-semibold">No open challenges yet – be the first.</p>
              <p className="text-gray-300 mt-1">Post a challenge and teams near you will find it.</p>
              <button onClick={() => navigate("/feed")} className="btn btn--game mt-4">Post a challenge</button>
            </div>
          )}
        </div>
      </section>

      {/* 5 · Second audience, placed where decided players have already scrolled past */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6 py-16">
        <motion.div {...reveal} className="surface-pad flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <img src={IMG.owner} alt="" className="hidden md:block w-52 shrink-0" loading="lazy" />
          <div className="md:flex-1">
            <h2 className="text-2xl font-bold text-white">Own an arena?</h2>
            <p className="mt-1 text-gray-300 max-w-xl">List your courts, fill empty hours and see who is looking for a game near you.</p>
          </div>
          <Link to="/signup" className="btn btn--outline btn--lg shrink-0">List your arena</Link>
        </motion.div>
      </section>

      {/* 6 · Last impression: one clear next step */}
      <section className="bg-gradient-to-r from-blue-900/60 to-emerald-900/40 border-t border-slate-800" style={{ backgroundImage: `url(${IMG.pattern})` }}>
        <motion.div {...reveal} className="mx-auto max-w-3xl px-4 py-16 text-center">
          <img src={IMG.versus} alt="" className="mx-auto mb-6 w-60" loading="lazy" />
          <h2 className="text-3xl sm:text-4xl font-bold text-white">Ready for your next game?</h2>
          <p className="mt-3 text-gray-200">Find an arena in seconds – and a team to play against.</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link to="/arenas" className="btn btn--primary btn--lg">Find an arena</Link>
            <Link to="/feed" className="btn btn--game btn--lg">Find a game</Link>
          </div>
        </motion.div>
      </section>

      <Footer />
    </div>
  );
};

export default Home;
