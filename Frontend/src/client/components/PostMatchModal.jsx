import { useState } from "react";
import PropTypes from "prop-types";
import axios from "axios";
import { toast } from "react-toastify";
import { API_BASE_URL } from "../../config/api";
import { SKILL_LEVELS, COST_SHARING, costTerms, MONEY_NOTE } from "../../config/app";

// Lets the person who booked a slot publish it as "looking for an opponent".
const PostMatchModal = ({ booking, onClose, onCreated }) => {
  const defaultPlayers = booking.arena?.teamSize || 5;
  const [form, setForm] = useState({
    teamName: "",
    skillLevel: "intermediate",
    playersPerTeam: defaultPlayers,
    costSharing: "split_equally",
    message: "",
  });
  const [saving, setSaving] = useState(false);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    if (!form.teamName.trim()) return toast.error("Please enter your team name.");
    setSaving(true);
    try {
      const res = await axios.post(
        `${API_BASE_URL}/api/matches`,
        { ...form, bookingId: booking._id },
        { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } }
      );
      toast.success("Posted! Other teams can now ask to play you.");
      onCreated(res.data);
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not create the post.");
    } finally {
      setSaving(false);
    }
  };

  const inputCls =
    "w-full bg-black/40 border border-blue-900/50 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-blue-400";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4" onClick={onClose}>
      <form
        onSubmit={submit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-slate-900 border border-blue-900/50 rounded-2xl p-6 space-y-4 max-h-[90vh] overflow-y-auto"
      >
        <h3 className="text-2xl font-bold text-white">Find an opponent</h3>
        <p className="text-sm text-gray-400">
          {booking.arena?.name} · {new Date(booking.bookingDate).toISOString().slice(0, 10)} · {booking.startTime} - {booking.endTime}
        </p>

        <div>
          <label className="block text-sm text-gray-300 mb-1">Your team name *</label>
          <input className={inputCls} value={form.teamName} onChange={set("teamName")} maxLength={40} placeholder="e.g. Lakeside FC" />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm text-gray-300 mb-1">Skill level</label>
            <select className={inputCls} value={form.skillLevel} onChange={set("skillLevel")}>
              {SKILL_LEVELS.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm text-gray-300 mb-1">Players per team</label>
            <input type="number" min="1" max="30" className={inputCls} value={form.playersPerTeam} onChange={set("playersPerTeam")} />
          </div>
        </div>

        <div>
          <label className="block text-sm text-gray-300 mb-1">Court fee</label>
          <select className={inputCls} value={form.costSharing} onChange={set("costSharing")}>
            {COST_SHARING.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
          </select>
          <p className="text-xs text-emerald-300 mt-2">{costTerms(form.costSharing, booking.totalAmount)}</p>
          <p className="text-xs text-gray-500 mt-1">{MONEY_NOTE}</p>
        </div>

        <div>
          <label className="block text-sm text-gray-300 mb-1">Message (optional)</label>
          <textarea className={inputCls} rows={3} maxLength={300} value={form.message} onChange={set("message")} placeholder="Friendly game, bring your own bibs…" />
        </div>

        <p className="text-xs text-gray-500">Your phone number and email are only shared with the team you accept.</p>

        <div className="flex justify-end gap-3 pt-2">
          <button type="button" onClick={onClose} className="px-5 py-2 rounded-lg border border-gray-600 text-gray-300 hover:text-white">
            Cancel
          </button>
          <button type="submit" disabled={saving} className="px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold disabled:opacity-50">
            {saving ? "Posting…" : "Post match"}
          </button>
        </div>
      </form>
    </div>
  );
};

PostMatchModal.propTypes = {
  booking: PropTypes.object.isRequired,
  onClose: PropTypes.func.isRequired,
  onCreated: PropTypes.func.isRequired,
};

export default PostMatchModal;
