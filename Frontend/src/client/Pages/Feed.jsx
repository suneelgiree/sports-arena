import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import axios from "axios";
import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { API_BASE_URL } from "../../config/api";
import useSports from "../../config/useSports";
import FeedCard from "../components/FeedCard";
import FeedComposer from "../components/FeedComposer";

const inputCls =
  "bg-black/40 border border-blue-900/50 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-blue-400";

const Feed = () => {
  const navigate = useNavigate();
  const sports = useSports();
  const user = useSelector((s) => s.user.user);

  const [sport, setSport] = useState("");
  const [q, setQ] = useState("");
  const [near, setNear] = useState(null); // { lat, lng }
  const [radiusKm, setRadiusKm] = useState(25);
  const [posts, setPosts] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [composerOpen, setComposerOpen] = useState(false);

  const load = useCallback(async (page = 1, f = { sport, q, near, radiusKm }) => {
    setLoading(true);
    try {
      const params = { page, limit: 8 };
      if (f.sport) params.sport = f.sport;
      if (f.q) params.q = f.q;
      if (f.near) Object.assign(params, { lat: f.near.lat, lng: f.near.lng, radiusKm: f.radiusKm });
      const res = await axios.get(`${API_BASE_URL}/api/feed`, { params });
      setPosts((prev) => (page === 1 ? res.data.posts : [...prev, ...res.data.posts]));
      setPagination(res.data.pagination);
    } catch {
      toast.error("Could not load the feed.");
    } finally {
      setLoading(false);
    }
  }, [sport, q, near, radiusKm]);

  useEffect(() => {
    load(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const apply = (patch) => {
    const next = { sport, q, near, radiusKm, ...patch };
    if ("sport" in patch) setSport(patch.sport);
    if ("near" in patch) setNear(patch.near);
    if ("radiusKm" in patch) setRadiusKm(patch.radiusKm);
    load(1, next);
  };

  const nearMe = () => {
    if (near) return apply({ near: null });
    if (!navigator.geolocation) return toast.error("Your browser cannot share its location.");
    navigator.geolocation.getCurrentPosition(
      (p) => apply({ near: { lat: p.coords.latitude, lng: p.coords.longitude } }),
      () => toast.error("Could not get your location. Please allow location access."),
      { timeout: 10000 }
    );
  };

  const canPost = !user || user.role === "user";

  const openComposer = () => {
    if (!user) {
      toast.info("Please log in to post a challenge.");
      return navigate("/login");
    }
    if (user.role !== "user") return toast.info("Only players can post challenges.");
    setComposerOpen((v) => !v);
  };

  return (
    <div className="min-h-screen bg-dark-950 py-10">
      <ToastContainer position="top-right" theme="dark" />
      <div className="container mx-auto max-w-3xl px-4">
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-white mb-2">
            Challenge <span className="text-emerald-400">Feed</span>
          </h1>
          <p className="text-gray-400">
            Teams looking for a game – at any arena or any ground near you. Post one, answer one, or just chat.
          </p>
          {!canPost && (
            <p className="mt-4 text-sm text-purple-200 bg-purple-900/20 border border-purple-500/30 rounded-lg p-3">
              You are signed in as an arena owner. Reply to teams below to tell them about free slots at your arena.
            </p>
          )}
          <div className="flex justify-center gap-3 mt-5">
            {canPost && (<button onClick={openComposer} className="px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold" data-testid="open-composer">
              {composerOpen ? "Close form" : "＋ Post a challenge"}
            </button>)}
            {user?.role === "user" && (
              <Link to="/my-feed" className="px-5 py-2 rounded-lg border border-blue-700 text-blue-300 hover:bg-blue-900/30">My challenges</Link>
            )}
          </div>
        </div>

        {composerOpen && (
          <div className="mb-8">
            <FeedComposer
              onCreated={(post) => {
                setComposerOpen(false);
                setPosts((p) => [post, ...p]);
              }}
            />
          </div>
        )}

        <div className="flex flex-wrap gap-3 mb-6 bg-black/30 border border-blue-900/40 rounded-xl p-3">
          <select className={inputCls} value={sport} onChange={(e) => apply({ sport: e.target.value })} aria-label="Sport">
            <option value="">All sports</option>
            {sports.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
          </select>
          <input
            className={`${inputCls} flex-1 min-w-[160px]`}
            placeholder="Search venue, area or team…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && load(1)}
          />
          <button onClick={nearMe} data-testid="near-me" className={`px-4 py-2 rounded-lg border ${near ? "bg-amber-600 border-amber-400 text-white" : "border-blue-700 text-blue-300 hover:bg-blue-900/30"}`}>
            📍 {near ? "Near me ✓" : "Near me"}
          </button>
          {near && (
            <select className={inputCls} value={radiusKm} onChange={(e) => apply({ radiusKm: Number(e.target.value) })} aria-label="Radius">
              {[5, 10, 25, 50, 100].map((r) => <option key={r} value={r}>within {r} km</option>)}
            </select>
          )}
          <button onClick={() => load(1)} className="px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-600 text-white">Search</button>
        </div>
        {near && <p className="text-xs text-gray-500 -mt-4 mb-4">Showing posts that have a map pin within {radiusKm} km, nearest first.</p>}

        <div className="space-y-5">
          {posts.map((p) => (
            <FeedCard key={p._id} post={p} onDeleted={(id) => setPosts((list) => list.filter((x) => x._id !== id))} />
          ))}
        </div>

        {loading && <p className="text-center text-gray-400 py-8">Loading…</p>}
        {!loading && posts.length === 0 && (
          <div className="text-center modern-card py-12">
            <p className="text-gray-300 text-lg mb-1">No challenges here yet.</p>
            <p className="text-gray-500">Be the first – post a challenge and let other teams find you.</p>
          </div>
        )}
        {!loading && pagination.page < pagination.totalPages && (
          <div className="text-center mt-6">
            <button onClick={() => load(pagination.page + 1)} className="px-6 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white">Load more</button>
          </div>
        )}
      </div>
    </div>
  );
};

export default Feed;
