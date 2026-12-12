import { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import PropTypes from "prop-types";
import { motion } from "framer-motion";
import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { API_BASE_URL } from "../../config/api";
import { SKILL_LEVELS, labelOf, costTerms, MONEY_NOTE } from "../../config/app";
import SportBadge from "../components/SportBadge";

const authHeaders = () => ({ headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } });
const dateOf = (d) => new Date(d).toISOString().slice(0, 10);

const STATUS_STYLE = {
  open: "bg-blue-500/20 text-blue-300",
  matched: "bg-emerald-500/20 text-emerald-300",
  closed: "bg-gray-500/20 text-gray-400",
  pending: "bg-amber-500/20 text-amber-300",
  accepted: "bg-emerald-500/20 text-emerald-300",
  rejected: "bg-red-500/20 text-red-300",
  withdrawn: "bg-gray-500/20 text-gray-400",
};

const Pill = ({ status }) => (
  <span className={`px-3 py-1 rounded-full text-xs font-semibold capitalize ${STATUS_STYLE[status] || ""}`}>{status}</span>
);

Pill.propTypes = { status: PropTypes.string };

const Contact = ({ person, title }) => (
  <div className="mt-3 rounded-lg border border-emerald-500/40 bg-emerald-900/20 p-3 text-sm text-emerald-100">
    <p className="font-semibold mb-1">{title}</p>
    <p>{person.FirstName} {person.LastName}</p>
    <p>📞 {person.phoneNumber || "—"}</p>
    <p>✉️ {person.Email}</p>
  </div>
);

Contact.propTypes = { person: PropTypes.object.isRequired, title: PropTypes.string };

// After the game both teams say who won. Two matching answers confirm the result.
const ResultPanel = ({ post, role, hostName, oppName, onDone }) => {
  const [busy, setBusy] = useState(false);
  const result = post.result || { status: "none" };
  const myReport = role === "host" ? result.hostReport : result.opponentReport;
  const nameOf = (outcome) => (outcome === "host_won" ? hostName : outcome === "opponent_won" ? oppName : null);

  // "We won" means host_won for the host, opponent_won for the opponent
  const options = [
    { label: "We won", value: role === "host" ? "host_won" : "opponent_won" },
    { label: "They won", value: role === "host" ? "opponent_won" : "host_won" },
    { label: "Draw", value: "draw" },
  ];

  const report = async (outcome) => {
    setBusy(true);
    try {
      await axios.patch(`${API_BASE_URL}/api/matches/${post._id}/result`, { outcome }, authHeaders());
      toast.success("Result saved");
      onDone();
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not save the result.");
    } finally {
      setBusy(false);
    }
  };

  const owes = post.opponentOwes;
  const settlement =
    owes === null || owes === undefined
      ? null
      : owes > 0
      ? `${oppName} pays Rs ${owes} to ${hostName}.`
      : `${hostName} covers the full court fee (Rs ${post.courtFee}).`;

  return (
    <div className="mt-3 rounded-lg border border-blue-900/50 bg-black/30 p-3 text-sm">
      <p className="text-gray-300">{costTerms(post.costSharing, post.courtFee)}</p>

      {result.status === "confirmed" && (
        <p className="mt-2 text-emerald-300 font-semibold">
          Final result: {result.outcome === "draw" ? "Draw" : `${nameOf(result.outcome)} won`}
        </p>
      )}
      {settlement && post.gameFinished && <p className="mt-1 text-white">💰 {settlement}</p>}

      {post.gameFinished && result.status !== "confirmed" && (
        <div className="mt-3">
          <p className="text-gray-300 mb-2">Game finished – who won?</p>
          <div className="flex flex-wrap gap-2">
            {options.map((o) => (
              <button
                key={o.value}
                disabled={busy}
                onClick={() => report(o.value)}
                className={`px-4 py-1 rounded border text-white disabled:opacity-50 ${
                  myReport === o.value ? "bg-emerald-700 border-emerald-400" : "bg-slate-800 border-slate-600 hover:bg-slate-700"
                }`}
              >
                {o.label}
              </button>
            ))}
          </div>
          {result.status === "pending" && myReport && <p className="mt-2 text-amber-300">Waiting for the other team to confirm.</p>}
          {result.status === "disputed" && (
            <p className="mt-2 text-red-300">The two answers do not match. Please talk to each other and update your answer.</p>
          )}
        </div>
      )}
      <p className="mt-2 text-xs text-gray-500">{MONEY_NOTE}</p>
    </div>
  );
};

ResultPanel.propTypes = {
  post: PropTypes.object.isRequired,
  role: PropTypes.string.isRequired,
  hostName: PropTypes.string,
  oppName: PropTypes.string,
  onDone: PropTypes.func.isRequired,
};

const MyMatches = () => {
  const navigate = useNavigate();
  const [tab, setTab] = useState("posts");
  const [posts, setPosts] = useState([]);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const [p, r] = await Promise.all([
        axios.get(`${API_BASE_URL}/api/my/matches`, authHeaders()),
        axios.get(`${API_BASE_URL}/api/my/match-requests`, authHeaders()),
      ]);
      setPosts(p.data.posts);
      setRequests(r.data.requests);
    } catch (err) {
      if (err.response?.status === 401) navigate("/login");
      else toast.error("Could not load your matches.");
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => {
    if (!localStorage.getItem("token")) return navigate("/login");
    load();
  }, [load, navigate]);

  const act = async (fn, okMsg) => {
    try {
      await fn();
      toast.success(okMsg);
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || "Something went wrong.");
    }
  };

  const respond = (id, action) =>
    act(() => axios.patch(`${API_BASE_URL}/api/match-requests/${id}/respond`, { action }, authHeaders()),
      action === "accept" ? "Opponent confirmed!" : "Request rejected");
  const closePost = (id) => {
    if (!window.confirm("Close this post? Pending requests will be rejected.")) return;
    act(() => axios.patch(`${API_BASE_URL}/api/matches/${id}/close`, {}, authHeaders()), "Post closed");
  };
  const withdraw = (id) => {
    if (!window.confirm("Withdraw your request?")) return;
    act(() => axios.patch(`${API_BASE_URL}/api/match-requests/${id}/withdraw`, {}, authHeaders()), "Request withdrawn");
  };

  const tabBtn = (key, label, count) => (
    <button
      onClick={() => setTab(key)}
      className={`px-6 py-2 rounded-full font-medium border ${
        tab === key ? "bg-blue-700 border-blue-400 text-white" : "bg-black/40 border-blue-900/40 text-gray-300"
      }`}
    >
      {label} ({count})
    </button>
  );

  return (
    <div className="min-h-screen bg-dark-950 py-10">
      <ToastContainer position="top-right" theme="dark" />
      <div className="container mx-auto max-w-4xl px-4">
        <h1 className="text-3xl font-bold text-white text-center mb-6">My Matches</h1>
        <div className="flex justify-center gap-3 mb-8">
          {tabBtn("posts", "Matches I posted", posts.length)}
          {tabBtn("requests", "Matches I asked to join", requests.length)}
        </div>

        {loading ? (
          <p className="text-center text-gray-400">Loading…</p>
        ) : tab === "posts" ? (
          posts.length === 0 ? (
            <div className="text-center modern-card py-12">
              <p className="text-gray-300 mb-4">You have not posted a match yet. Open My Bookings and press “Find Opponent”.</p>
              <button className="btn-primary" onClick={() => navigate("/mybooking")}>My Bookings →</button>
            </div>
          ) : (
            <div className="space-y-6">
              {posts.map((post) => (
                <motion.div key={post._id} className="modern-card" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }}>
                  <div className="flex flex-wrap justify-between items-start gap-3">
                    <div>
                      <h3 className="text-xl font-bold text-white">{post.teamName} <SportBadge sport={post.sport} className="ml-2 align-middle" /></h3>
                      <p className="text-gray-300">{post.arena?.name} · {post.arena?.location}</p>
                      <p className="text-emerald-300 font-semibold">{dateOf(post.bookingDate)} · {post.startTime} - {post.endTime}</p>
                      <p className="text-sm text-gray-400">{labelOf(SKILL_LEVELS, post.skillLevel)} · {post.playersPerTeam} per side</p>
                    </div>
                    <div className="text-right space-y-2">
                      <Pill status={post.status} />
                      {post.status !== "closed" && !(post.status === "matched" && post.gameFinished) && (
                        <div><button onClick={() => closePost(post._id)} className="text-sm text-red-400 hover:text-red-300 underline">Close post</button></div>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 border-t border-blue-900/40 pt-4">
                    <p className="text-sm text-gray-400 mb-2">Requests ({post.requests.length})</p>
                    {post.requests.length === 0 && <p className="text-gray-500 text-sm">Nobody has asked yet.</p>}
                    {post.requests.map((r) => (
                      <div key={r._id} className="rounded-lg bg-black/30 border border-blue-900/30 p-3 mb-2">
                        <div className="flex flex-wrap justify-between items-center gap-2">
                          <div>
                            <p className="text-white font-semibold">{r.teamName} <span className="text-gray-400 font-normal text-sm">· {r.playersCount} players · {r.requester.FirstName} {r.requester.LastName}</span></p>
                            {r.message && <p className="text-sm text-gray-400 italic">“{r.message}”</p>}
                          </div>
                          {r.status === "pending" && post.status === "open" ? (
                            <div className="flex gap-2">
                              <button onClick={() => respond(r._id, "accept")} className="px-4 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-sm">Accept</button>
                              <button onClick={() => respond(r._id, "reject")} className="px-4 py-1 rounded bg-slate-700 hover:bg-slate-600 text-white text-sm">Reject</button>
                            </div>
                          ) : (
                            <Pill status={r.status} />
                          )}
                        </div>
                        {r.status === "accepted" && (
                          <>
                            <Contact person={r.requester} title="Your opponent – contact them to confirm details" />
                            <ResultPanel post={post} role="host" hostName={post.teamName} oppName={r.teamName} onDone={load} />
                          </>
                        )}
                      </div>
                    ))}
                  </div>
                </motion.div>
              ))}
            </div>
          )
        ) : requests.length === 0 ? (
          <div className="text-center modern-card py-12">
            <p className="text-gray-300 mb-4">You have not asked to join any match yet.</p>
            <button className="btn-primary" onClick={() => navigate("/opponents")}>Find Opponent →</button>
          </div>
        ) : (
          <div className="space-y-6">
            {requests.map((r) => (
              <motion.div key={r._id} className="modern-card" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }}>
                <div className="flex flex-wrap justify-between items-start gap-3">
                  <div>
                    <h3 className="text-xl font-bold text-white">
                      vs {r.post.teamName} <SportBadge sport={r.post.sport} className="ml-2 align-middle" />
                    </h3>
                    <p className="text-gray-300">{r.post.arena?.name} · {r.post.arena?.location}</p>
                    <p className="text-emerald-300 font-semibold">{dateOf(r.post.bookingDate)} · {r.post.startTime} - {r.post.endTime}</p>
                    <p className="text-sm text-gray-400">You play as “{r.teamName}” ({r.playersCount} players)</p>
                  </div>
                  <div className="text-right space-y-2">
                    <Pill status={r.status} />
                    {["pending", "accepted"].includes(r.status) && !r.post.gameFinished && (
                      <div><button onClick={() => withdraw(r._id)} className="text-sm text-red-400 hover:text-red-300 underline">Withdraw</button></div>
                    )}
                  </div>
                </div>
                {r.status === "accepted" && (
                  <>
                    <Contact person={r.post.host} title="You are in! Host contact" />
                    <ResultPanel post={r.post} role="opponent" hostName={r.post.teamName} oppName={r.teamName} onDone={load} />
                  </>
                )}
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default MyMatches;
