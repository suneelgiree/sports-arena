import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import PropTypes from "prop-types";
import axios from "axios";
import { format } from "date-fns";
import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { API_BASE_URL } from "../../config/api";
import SportBadge from "../components/SportBadge";

const auth = () => ({ headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } });
const STYLE = {
  open: "bg-blue-500/20 text-blue-300", matched: "bg-emerald-500/20 text-emerald-300", closed: "bg-gray-500/20 text-gray-400",
  pending: "bg-amber-500/20 text-amber-300", accepted: "bg-emerald-500/20 text-emerald-300",
  rejected: "bg-red-500/20 text-red-300", withdrawn: "bg-gray-500/20 text-gray-400",
};
const Pill = ({ status }) => <span className={`px-3 py-1 rounded-full text-xs font-semibold capitalize ${STYLE[status] || ""}`}>{status}</span>;
Pill.propTypes = { status: PropTypes.string };

const Contact = ({ who, title }) => (
  <div className="mt-3 rounded-lg border border-emerald-500/40 bg-emerald-900/20 p-3 text-sm text-emerald-100">
    <p className="font-semibold mb-1">{title}</p>
    <p>{who.name}</p>
    <p>📞 {who.phoneNumber || "—"}</p>
    <p>✉️ {who.Email}</p>
  </div>
);
Contact.propTypes = { who: PropTypes.object.isRequired, title: PropTypes.string };

const when = (d) => (d ? format(new Date(d), "EEE d MMM, h:mm a") : "Flexible time");

const MyFeed = () => {
  const navigate = useNavigate();
  const [tab, setTab] = useState("posts");
  const [posts, setPosts] = useState([]);
  const [answers, setAnswers] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const [p, a] = await Promise.all([
        axios.get(`${API_BASE_URL}/api/my/feed`, auth()),
        axios.get(`${API_BASE_URL}/api/my/feed-challenges`, auth()),
      ]);
      setPosts(p.data.posts);
      setAnswers(a.data.challenges);
    } catch (err) {
      if (err.response?.status === 401 || err.response?.status === 403) navigate("/login");
      else toast.error("Could not load your challenges.");
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => {
    if (!localStorage.getItem("token")) return navigate("/login");
    load();
  }, [load, navigate]);

  const act = async (fn, msg) => {
    try { await fn(); toast.success(msg); load(); }
    catch (err) { toast.error(err.response?.data?.message || "Something went wrong."); }
  };
  const respond = (id, action) =>
    act(() => axios.patch(`${API_BASE_URL}/api/feed/challenges/${id}/respond`, { action }, auth()), action === "accept" ? "Opponent confirmed!" : "Rejected");
  const withdraw = (id) => window.confirm("Withdraw your answer?") && act(() => axios.patch(`${API_BASE_URL}/api/feed/challenges/${id}/withdraw`, {}, auth()), "Withdrawn");
  const closePost = (id) => window.confirm("Close this challenge?") && act(() => axios.patch(`${API_BASE_URL}/api/feed/${id}/close`, {}, auth()), "Closed");

  const tabBtn = (key, label, n) => (
    <button onClick={() => setTab(key)} className={`px-6 py-2 rounded-full font-medium border ${tab === key ? "bg-blue-700 border-blue-400 text-white" : "bg-black/40 border-blue-900/40 text-gray-300"}`}>
      {label} ({n})
    </button>
  );

  return (
    <div className="min-h-screen bg-dark-950 py-10">
      <ToastContainer position="top-right" theme="dark" />
      <div className="container mx-auto max-w-4xl px-4">
        <h1 className="text-3xl font-bold text-white text-center mb-6">My Challenges</h1>
        <div className="flex justify-center gap-3 mb-8">
          {tabBtn("posts", "My posts", posts.length)}
          {tabBtn("answers", "Challenges I accepted", answers.length)}
        </div>

        {loading ? <p className="text-center text-gray-400">Loading…</p> : tab === "posts" ? (
          posts.length === 0 ? (
            <div className="text-center modern-card py-12">
              <p className="text-gray-300 mb-4">You have no open challenges.</p>
              <button className="btn-primary" onClick={() => navigate("/feed")}>Go to the feed →</button>
            </div>
          ) : (
            <div className="space-y-6">
              {posts.map((p) => (
                <div key={p._id} className="modern-card" data-testid="my-feed-post">
                  <div className="flex flex-wrap justify-between gap-3">
                    <div>
                      <h3 className="text-xl font-bold text-white">{p.teamName} <SportBadge sport={p.sport} className="ml-2 align-middle" /></h3>
                      <p className="text-gray-300">📍 {p.venue.name}{p.venue.address ? ` · ${p.venue.address}` : ""}</p>
                      <p className="text-emerald-300 font-semibold">{when(p.playAt)}</p>
                    </div>
                    <div className="text-right space-y-2">
                      <Pill status={p.expired && p.status === "open" ? "closed" : p.status} />
                      {p.status === "open" && <div><button onClick={() => closePost(p._id)} className="text-sm text-red-400 underline">Close</button></div>}
                    </div>
                  </div>
                  <div className="mt-4 border-t border-blue-900/40 pt-4">
                    <p className="text-sm text-gray-400 mb-2">Teams that accepted ({p.challenges.length})</p>
                    {p.challenges.length === 0 && <p className="text-sm text-gray-500">Nobody has answered yet.</p>}
                    {p.challenges.map((c) => (
                      <div key={c._id} className="rounded-lg bg-black/30 border border-blue-900/30 p-3 mb-2">
                        <div className="flex flex-wrap justify-between items-center gap-2">
                          <div>
                            <p className="text-white font-semibold">{c.teamName} <span className="text-gray-400 font-normal text-sm">· {c.playersCount} players · {c.responder.name}</span></p>
                            {c.message && <p className="text-sm text-gray-400 italic">“{c.message}”</p>}
                          </div>
                          {c.status === "pending" && p.status === "open" ? (
                            <div className="flex gap-2">
                              <button onClick={() => respond(c._id, "accept")} className="px-4 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-sm">Accept</button>
                              <button onClick={() => respond(c._id, "reject")} className="px-4 py-1 rounded bg-slate-700 hover:bg-slate-600 text-white text-sm">Reject</button>
                            </div>
                          ) : <Pill status={c.status} />}
                        </div>
                        {c.status === "accepted" && <Contact who={c.responder} title="Your opponent – contact them to fix the details" />}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )
        ) : answers.length === 0 ? (
          <div className="text-center modern-card py-12">
            <p className="text-gray-300 mb-4">You have not accepted any challenge yet.</p>
            <button className="btn-primary" onClick={() => navigate("/feed")}>Browse the feed →</button>
          </div>
        ) : (
          <div className="space-y-6">
            {answers.map((c) => (
              <div key={c._id} className="modern-card" data-testid="my-feed-answer">
                <div className="flex flex-wrap justify-between gap-3">
                  <div>
                    <h3 className="text-xl font-bold text-white">vs {c.post.teamName} <SportBadge sport={c.post.sport} className="ml-2 align-middle" /></h3>
                    <p className="text-gray-300">📍 {c.post.venue.name}</p>
                    <p className="text-emerald-300 font-semibold">{when(c.post.playAt)}</p>
                    <p className="text-sm text-gray-400">You play as “{c.teamName}” ({c.playersCount} players)</p>
                  </div>
                  <div className="text-right space-y-2">
                    <Pill status={c.status} />
                    {["pending", "accepted"].includes(c.status) && <div><button onClick={() => withdraw(c._id)} className="text-sm text-red-400 underline">Withdraw</button></div>}
                  </div>
                </div>
                {c.status === "accepted" && <Contact who={c.post.author} title="You are in! Contact the poster" />}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default MyFeed;
