import { useState } from "react";
import PropTypes from "prop-types";
import { Link, useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import axios from "axios";
import { format, formatDistanceToNow } from "date-fns";
import { toast } from "react-toastify";
import { API_BASE_URL } from "../../config/api";
import { SKILL_LEVELS, labelOf, mapsUrl } from "../../config/app";
import SportBadge from "./SportBadge";
import LocationPicker from "./LocationPicker";

const auth = () => ({ headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } });
const inputCls = "w-full bg-black/40 border border-blue-900/50 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-blue-400";

const FeedCard = ({ post, onDeleted }) => {
  const navigate = useNavigate();
  const user = useSelector((s) => s.user.user);
  const mine = user && String(user._id) === String(post.author._id);
  const isPlayer = !user || user.role === "user"; // arena owners / admins can read and comment only

  const [showMap, setShowMap] = useState(false);
  const [showComments, setShowComments] = useState(false);
  const [comments, setComments] = useState(null);
  const [commentCount, setCommentCount] = useState(post.commentCount);
  const [text, setText] = useState("");
  const [accepting, setAccepting] = useState(false);
  const [form, setForm] = useState({ teamName: "", playersCount: post.playersPerTeam, message: "" });
  const [sent, setSent] = useState(false);

  const loadComments = async () => {
    const res = await axios.get(`${API_BASE_URL}/api/feed/${post._id}/comments`);
    setComments(res.data.comments);
    setCommentCount(res.data.comments.length);
  };
  const toggleComments = async () => {
    if (!showComments && comments === null) await loadComments().catch(() => toast.error("Could not load comments."));
    setShowComments((v) => !v);
  };

  const needLogin = () => {
    if (!user) {
      toast.info("Please log in first.");
      navigate("/login");
      return true;
    }
    return false;
  };

  const sendComment = async (e) => {
    e.preventDefault();
    if (needLogin() || !text.trim()) return;
    try {
      const res = await axios.post(`${API_BASE_URL}/api/feed/${post._id}/comments`, { text }, auth());
      setComments((c) => [...(c || []), res.data]);
      setCommentCount((n) => n + 1);
      setText("");
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not post your comment.");
    }
  };

  const removeComment = async (id) => {
    try {
      await axios.delete(`${API_BASE_URL}/api/feed/comments/${id}`, auth());
      setComments((c) => c.filter((x) => x._id !== id));
      setCommentCount((n) => n - 1);
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not delete the comment.");
    }
  };

  const openAccept = () => {
    if (needLogin()) return;
    if (user.role !== "user") return toast.info("Only players can accept a challenge.");
    setAccepting(true);
  };

  const sendChallenge = async (e) => {
    e.preventDefault();
    if (!form.teamName.trim()) return toast.error("Please enter your team name.");
    try {
      await axios.post(`${API_BASE_URL}/api/feed/${post._id}/challenges`, form, auth());
      toast.success("Challenge accepted! The poster will review your request – see My Challenges.");
      setSent(true);
      setAccepting(false);
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not send your answer.");
    }
  };

  const closePost = async () => {
    if (!window.confirm("Close this challenge?")) return;
    try { await axios.patch(`${API_BASE_URL}/api/feed/${post._id}/close`, {}, auth()); onDeleted(post._id); }
    catch (err) { toast.error(err.response?.data?.message || "Could not close the post."); }
  };
  const deletePost = async () => {
    if (!window.confirm("Delete this post for good?")) return;
    try { await axios.delete(`${API_BASE_URL}/api/feed/${post._id}`, auth()); onDeleted(post._id); }
    catch (err) { toast.error(err.response?.data?.message || "Could not delete the post."); }
  };

  return (
    <article className="modern-card space-y-3" data-testid="feed-card">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-blue-800 flex items-center justify-center text-white font-bold">
            {post.author.name.charAt(0)}
          </div>
          <div>
            <p className="text-white font-semibold">{post.teamName} <span className="text-gray-400 font-normal text-sm">· {post.author.name}</span></p>
            <p className="text-xs text-gray-500">{formatDistanceToNow(new Date(post.createdAt), { addSuffix: true })}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {post.distanceKm !== null && post.distanceKm !== undefined && (
            <span className="text-xs px-2 py-1 rounded-full bg-amber-500/20 text-amber-300">{post.distanceKm} km away</span>
          )}
          <SportBadge sport={post.sport} />
        </div>
      </header>

      <div className="rounded-lg bg-black/30 border border-blue-900/40 p-3">
        <p className="text-white font-medium flex flex-wrap items-center gap-2">
          📍 {post.venue.name}
          {post.venue.arena && !isPlayer ? (
            <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-600/30 text-emerald-300">Registered arena</span>
          ) : post.venue.arena ? (
            <Link to={`/arena/${post.venue.arena}`} className="text-xs px-2 py-0.5 rounded-full bg-emerald-600/30 text-emerald-300 hover:bg-emerald-600/50">
              Registered arena · View &amp; book
            </Link>
          ) : (
            <span className="text-xs px-2 py-0.5 rounded-full bg-slate-700 text-slate-300">Unlisted venue</span>
          )}
        </p>
        {post.venue.address && <p className="text-sm text-gray-400 mt-1">{post.venue.address}</p>}
        <div className="flex flex-wrap gap-3 mt-2 text-sm">
          <a href={mapsUrl(post.venue, post.location)} target="_blank" rel="noopener noreferrer" className="text-blue-300 hover:underline">Open in Google Maps ↗</a>
          {post.location && (
            <button type="button" onClick={() => setShowMap((v) => !v)} className="text-blue-300 hover:underline">
              {showMap ? "Hide map" : "Show pin on map"}
            </button>
          )}
        </div>
        {showMap && post.location && <div className="mt-3"><LocationPicker value={post.location} readOnly height={200} /></div>}
      </div>

      <div className="flex flex-wrap gap-2 text-xs">
        {post.playAt && <span className="px-2 py-1 rounded bg-emerald-900/40 text-emerald-300 font-semibold">🗓 {format(new Date(post.playAt), "EEE d MMM, h:mm a")}</span>}
        <span className="px-2 py-1 rounded bg-slate-800 text-gray-300">{labelOf(SKILL_LEVELS, post.skillLevel)}</span>
        <span className="px-2 py-1 rounded bg-slate-800 text-gray-300">{post.playersPerTeam} per side</span>
        {post.challengeCount > 0 && <span className="px-2 py-1 rounded bg-amber-900/30 text-amber-300">{post.challengeCount} team(s) answered</span>}
      </div>

      {post.text && <p className="text-gray-200 whitespace-pre-line">{post.text}</p>}

      <footer className="flex flex-wrap items-center gap-3 pt-2 border-t border-blue-900/30">
        {mine ? (
          <>
            <Link to="/my-feed" className="px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-600 text-white text-sm font-semibold">Manage answers</Link>
            <button onClick={closePost} className="text-sm text-gray-300 underline">Close</button>
            <button onClick={deletePost} className="text-sm text-red-400 underline">Delete</button>
          </>
        ) : isPlayer ? (
          <button onClick={openAccept} disabled={sent} className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-700 disabled:text-gray-400 text-white text-sm font-semibold">
            {sent ? "Answer sent ✓" : "⚔️ Accept challenge"}
          </button>
        ) : null}
        <button onClick={toggleComments} className="text-sm text-gray-300 hover:text-white">💬 Comments ({commentCount})</button>
      </footer>

      {showComments && (
        <div className="space-y-2" data-testid="comments">
          {(comments || []).map((c) => {
            const canDelete = user && (String(user._id) === String(c.author._id) || mine || user.role === "admin");
            return (
              <div key={c._id} className="flex justify-between gap-3 rounded-lg bg-black/30 px-3 py-2 text-sm">
                <p className="text-gray-200">
                  <span className="font-semibold text-white">{c.author.name}</span>
                  {c.author.isOwner && <span className="ml-1 text-xs px-1.5 rounded bg-purple-700/50 text-purple-200">arena owner</span>}
                  <span className="text-gray-300"> {c.text}</span>
                </p>
                {canDelete && <button onClick={() => removeComment(c._id)} className="text-xs text-red-400 shrink-0">delete</button>}
              </div>
            );
          })}
          {comments?.length === 0 && <p className="text-sm text-gray-500">No comments yet – be the first.</p>}
          <form onSubmit={sendComment} className="flex gap-2">
            <input className={inputCls} value={text} onChange={(e) => setText(e.target.value)} maxLength={300} placeholder="Write a comment…" />
            <button className="px-4 rounded-lg bg-blue-700 hover:bg-blue-600 text-white">Send</button>
          </form>
        </div>
      )}

      {accepting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4" onClick={() => setAccepting(false)}>
          <form onSubmit={sendChallenge} onClick={(e) => e.stopPropagation()} className="w-full max-w-md bg-slate-900 border border-blue-900/50 rounded-2xl p-6 space-y-4">
            <h3 className="text-2xl font-bold text-white">Accept {post.teamName}&apos;s challenge</h3>
            <p className="text-sm text-gray-400">{post.venue.name}{post.playAt ? ` · ${format(new Date(post.playAt), "EEE d MMM, h:mm a")}` : ""}</p>
            <input className={inputCls} placeholder="Your team name *" maxLength={40} value={form.teamName} onChange={(e) => setForm({ ...form, teamName: e.target.value })} />
            <input type="number" min="1" max="30" className={inputCls} value={form.playersCount} onChange={(e) => setForm({ ...form, playersCount: e.target.value })} />
            <textarea className={inputCls} rows={3} maxLength={300} placeholder="Message (optional)" value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} />
            <p className="text-xs text-gray-500">Your phone and email are only shared if {post.author.name} picks your team.</p>
            <div className="flex justify-end gap-3">
              <button type="button" onClick={() => setAccepting(false)} className="px-5 py-2 rounded-lg border border-gray-600 text-gray-300">Cancel</button>
              <button type="submit" className="px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold">Send</button>
            </div>
          </form>
        </div>
      )}
    </article>
  );
};

FeedCard.propTypes = { post: PropTypes.object.isRequired, onDeleted: PropTypes.func.isRequired };
export default FeedCard;
