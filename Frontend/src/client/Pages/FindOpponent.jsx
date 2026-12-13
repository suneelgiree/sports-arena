import { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import axios from "axios";
import { motion } from "framer-motion";
import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { API_BASE_URL, getImageUrl } from "../../config/api";
import useSports from "../../config/useSports";
import { SKILL_LEVELS, COST_SHARING, labelOf, costTerms, MONEY_NOTE } from "../../config/app";
import SportBadge from "../components/SportBadge";
import PlayTabs from "../components/PlayTabs";
import EmptyState from "../components/EmptyState";

const inputCls = "field !w-auto";

const FindOpponent = () => {
  const navigate = useNavigate();
  const sports = useSports();
  const user = useSelector((state) => state.user.user);

  const [filters, setFilters] = useState({ sport: "", location: "", date: "", skillLevel: "" });
  const [posts, setPosts] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [requesting, setRequesting] = useState(null); // post the person wants to challenge
  const [form, setForm] = useState({ teamName: "", playersCount: "", message: "" });
  const [sending, setSending] = useState(false);

  const load = useCallback(async (page = 1, f = filters) => {
    setLoading(true);
    try {
      const params = { page, limit: 9 };
      Object.entries(f).forEach(([k, v]) => v && (params[k] = v));
      const res = await axios.get(`${API_BASE_URL}/api/matches`, { params });
      setPosts(res.data.posts);
      setPagination(res.data.pagination);
    } catch {
      toast.error("Could not load matches.");
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    load(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setFilter = (k, v) => {
    const next = { ...filters, [k]: v };
    setFilters(next);
    if (k !== "location") load(1, next); // location is applied with the Search button
  };

  const openRequest = (post) => {
    if (!user) {
      toast.info("Please log in to challenge a team.");
      return navigate("/login");
    }
    if (user.role !== "user") return toast.info("Only players can challenge a team.");
    setForm({ teamName: "", playersCount: post.playersPerTeam, message: "" });
    setRequesting(post);
  };

  const sendRequest = async (e) => {
    e.preventDefault();
    if (!form.teamName.trim()) return toast.error("Please enter your team name.");
    setSending(true);
    try {
      await axios.post(`${API_BASE_URL}/api/matches/${requesting._id}/requests`, form, {
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
      });
      toast.success("Request sent! You will see the answer in My Matches.");
      setRequesting(null);
      load(pagination.page);
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not send the request.");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="page py-10">
      <ToastContainer position="top-right" theme="dark" />
      <div className="container mx-auto max-w-screen-xl px-4 lg:px-6">
        <PlayTabs active="booked" />
        <motion.div className="text-center mb-8" initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }}>
          <h1 className="page-title">
            Booked games <span className="text-emerald-400">needing a team</span>
          </h1>
          <p className="page-sub mx-auto">Teams that already booked an arena and are looking for someone to play against.</p>
        </motion.div>

        {/* Filters */}
        <div className="grid grid-cols-1 md:grid-cols-5 gap-3 mb-8 bg-black/30 border border-blue-900/40 rounded-xl p-4">
          <select className={inputCls} value={filters.sport} onChange={(e) => setFilter("sport", e.target.value)}>
            <option value="">All sports</option>
            {sports.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
          </select>
          <select className={inputCls} value={filters.skillLevel} onChange={(e) => setFilter("skillLevel", e.target.value)}>
            <option value="">Any skill level</option>
            {SKILL_LEVELS.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
          </select>
          <input type="date" className={inputCls} value={filters.date} min={new Date().toLocaleDateString("en-CA")} onChange={(e) => setFilter("date", e.target.value)} />
          <input
            className={inputCls}
            placeholder="Location (e.g. Lakeside)"
            value={filters.location}
            onChange={(e) => setFilter("location", e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && load(1)}
          />
          <button onClick={() => load(1)} className="btn btn--primary">
            Search
          </button>
        </div>

        {loading ? (
          <p className="text-center text-gray-400 py-20">Loading matches…</p>
        ) : posts.length === 0 ? (
          <EmptyState
            icon="🤝"
            title="No open matches found"
            text="Book an arena and post your game – or check the open challenges."
            action={<div className="flex flex-wrap justify-center gap-3"><button onClick={() => navigate("/arenas")} className="btn btn--primary">Find arenas</button><button onClick={() => navigate("/feed")} className="btn btn--game">Open challenges</button></div>}
          />
        ) : (
          <>
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {posts.map((post) => {
                const mine = user && String(user._id) === String(post.host?._id);
                return (
                  <motion.div key={post._id} className="surface-pad flex flex-col" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
                    <div className="relative">
                      <img src={getImageUrl(post.arena?.images?.[0])} alt={post.arena?.name} className="w-full h-40 object-cover rounded-lg" />
                      <SportBadge sport={post.sport} className="absolute top-2 left-2" />
                    </div>
                    <div className="pt-4 flex-1 space-y-2">
                      <h3 className="text-xl font-bold text-white">{post.teamName}</h3>
                      <p className="text-sm text-gray-400">
                        hosted by {post.host?.FirstName} {post.host?.LastName?.charAt(0)}.
                      </p>
                      <p className="text-gray-200">{post.arena?.name}</p>
                      <p className="text-sm text-gray-400">{post.arena?.location}</p>
                      <p className="text-emerald-300 font-semibold">
                        {new Date(post.bookingDate).toISOString().slice(0, 10)} · {post.startTime} - {post.endTime}
                      </p>
                      <div className="flex flex-wrap gap-2 text-xs">
                        <span className="px-2 py-1 rounded bg-slate-800 text-gray-300">{labelOf(SKILL_LEVELS, post.skillLevel)}</span>
                        <span className="px-2 py-1 rounded bg-slate-800 text-gray-300">{post.playersPerTeam} per side</span>
                        <span className="px-2 py-1 rounded bg-slate-800 text-gray-300">{labelOf(COST_SHARING, post.costSharing)}{post.costSharing === "loser_pays" ? ` · Rs ${post.courtFee}` : ""}</span>
                      </div>
                      {post.message && <p className="text-sm text-gray-400 italic">“{post.message}”</p>}
                      {post.pendingRequests > 0 && (
                        <p className="text-xs text-amber-300">{post.pendingRequests} team(s) already asked</p>
                      )}
                    </div>
                    <button
                      disabled={mine}
                      onClick={() => openRequest(post)}
                      className="btn btn--game btn--block mt-4"
                    >
                      {mine ? "Your match" : "Challenge this team"}
                    </button>
                  </motion.div>
                );
              })}
            </div>

            {pagination.totalPages > 1 && (
              <div className="flex justify-center items-center gap-4 mt-8 text-gray-300">
                <button disabled={pagination.page <= 1} onClick={() => load(pagination.page - 1)} className="btn btn--quiet btn--sm">Previous</button>
                <span>Page {pagination.page} of {pagination.totalPages}</span>
                <button disabled={pagination.page >= pagination.totalPages} onClick={() => load(pagination.page + 1)} className="btn btn--quiet btn--sm">Next</button>
              </div>
            )}
          </>
        )}
      </div>

      {requesting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4" onClick={() => setRequesting(null)}>
          <form onSubmit={sendRequest} onClick={(e) => e.stopPropagation()} className="w-full max-w-md bg-slate-900 border border-blue-900/50 rounded-2xl p-6 space-y-4">
            <h3 className="text-2xl font-bold text-white">Challenge {requesting.teamName}</h3>
            <p className="text-sm text-gray-400">
              {requesting.arena?.name} · {new Date(requesting.bookingDate).toISOString().slice(0, 10)} · {requesting.startTime} - {requesting.endTime}
            </p>
            <p className="text-sm text-emerald-300 bg-emerald-900/20 border border-emerald-500/30 rounded-lg p-3">
              {costTerms(requesting.costSharing, requesting.courtFee)}
              <span className="block text-xs text-gray-400 mt-1">{MONEY_NOTE}</span>
            </p>
            <input className="field" placeholder="Your team name *" maxLength={40} value={form.teamName} onChange={(e) => setForm({ ...form, teamName: e.target.value })} />
            <input type="number" min="1" max="30" className="field" placeholder="Players" value={form.playersCount} onChange={(e) => setForm({ ...form, playersCount: e.target.value })} />
            <textarea className="field" rows={3} maxLength={300} placeholder="Message (optional)" value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} />
            <div className="flex justify-end gap-3">
              <button type="button" onClick={() => setRequesting(null)} className="btn btn--quiet">Cancel</button>
              <button type="submit" disabled={sending} className="btn btn--game">
                {sending ? "Sending…" : "Send request"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default FindOpponent;
