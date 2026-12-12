import { useEffect, useState } from "react";
import PropTypes from "prop-types";
import axios from "axios";
import { format } from "date-fns";
import { toast } from "react-toastify";
import { API_BASE_URL } from "../../config/api";
import useSports from "../../config/useSports";
import { SKILL_LEVELS } from "../../config/app";
import LocationPicker from "./LocationPicker";

const inputCls =
  "w-full bg-black/40 border border-blue-900/50 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-blue-400";

const FeedComposer = ({ onCreated }) => {
  const sports = useSports();
  const [form, setForm] = useState({
    sport: "futsal", teamName: "", skillLevel: "intermediate", playersPerTeam: 5,
    venueMode: "custom", arenaId: "", venueName: "", venueAddress: "", playAt: "", text: "",
  });
  const [pin, setPin] = useState(null);
  const [arenas, setArenas] = useState([]);
  const [saving, setSaving] = useState(false);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  // keep players-per-team in step with the chosen sport
  useEffect(() => {
    const s = sports.find((x) => x.key === form.sport);
    if (s) setForm((f) => ({ ...f, playersPerTeam: s.defaultTeamSize }));
  }, [form.sport, sports]);

  useEffect(() => {
    axios.get(`${API_BASE_URL}/api/arena`, { params: { sport: form.sport } })
      .then((r) => { setArenas(r.data.arenas); setForm((f) => ({ ...f, arenaId: "" })); })
      .catch(() => setArenas([]));
  }, [form.sport]);

  const submit = async (e) => {
    e.preventDefault();
    if (!form.teamName.trim()) return toast.error("Please enter your team name.");
    if (form.venueMode === "arena" && !form.arenaId) return toast.error("Please choose an arena.");
    if (form.venueMode === "custom" && !form.venueName.trim()) return toast.error("Please type the venue name.");

    const body = {
      sport: form.sport, teamName: form.teamName, skillLevel: form.skillLevel,
      playersPerTeam: form.playersPerTeam, text: form.text,
      playAt: form.playAt ? new Date(form.playAt).toISOString() : undefined,
      lat: pin?.lat, lng: pin?.lng,
      ...(form.venueMode === "arena"
        ? { arenaId: form.arenaId }
        : { venueName: form.venueName, venueAddress: form.venueAddress }),
    };

    setSaving(true);
    try {
      const res = await axios.post(`${API_BASE_URL}/api/feed`, body, {
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
      });
      toast.success("Your challenge is live!");
      setForm((f) => ({ ...f, teamName: "", venueName: "", venueAddress: "", playAt: "", text: "" }));
      setPin(null);
      onCreated(res.data);
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not post your challenge.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="modern-card space-y-4" data-testid="feed-composer">
      <h2 className="text-xl font-bold text-white">Post a challenge</h2>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-sm text-gray-300 mb-1">Sport</label>
          <select className={inputCls} value={form.sport} onChange={set("sport")}>
            {sports.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-sm text-gray-300 mb-1">Your team name *</label>
          <input className={inputCls} value={form.teamName} onChange={set("teamName")} maxLength={40} placeholder="e.g. Thamel Tigers" />
        </div>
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
        <p className="block text-sm text-gray-300 mb-2">Where do you want to play?</p>
        <div className="flex gap-6 mb-3 text-sm text-gray-200">
          <label className="flex items-center gap-2"><input type="radio" name="venueMode" checked={form.venueMode === "custom"} onChange={() => setForm({ ...form, venueMode: "custom" })} /> Any venue (not on this app)</label>
          <label className="flex items-center gap-2"><input type="radio" name="venueMode" checked={form.venueMode === "arena"} onChange={() => setForm({ ...form, venueMode: "arena" })} /> A registered arena</label>
        </div>
        {form.venueMode === "arena" ? (
          <select className={inputCls} value={form.arenaId} onChange={set("arenaId")} data-testid="arena-select">
            <option value="">{arenas.length ? "Choose an arena…" : "No arenas for this sport yet"}</option>
            {arenas.map((a) => <option key={a._id} value={a._id}>{a.name} – {a.location}</option>)}
          </select>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            <input className={inputCls} value={form.venueName} onChange={set("venueName")} maxLength={80} placeholder="Venue name *" />
            <input className={inputCls} value={form.venueAddress} onChange={set("venueAddress")} maxLength={160} placeholder="Area / address (optional)" />
          </div>
        )}
      </div>

      <div>
        <label className="block text-sm text-gray-300 mb-1">Pin the play location (optional)</label>
        <LocationPicker value={pin} onChange={setPin} />
        <p className="text-xs text-gray-500 mt-1">Pin the place where you want to play – not your home. Players near it will find your post.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-sm text-gray-300 mb-1">Preferred date &amp; time (optional)</label>
          <input type="datetime-local" className={`${inputCls} [color-scheme:dark]`} value={form.playAt} min={format(new Date(), "yyyy-MM-dd'T'HH:mm")} onChange={set("playAt")} />
        </div>
      </div>

      <div>
        <label className="block text-sm text-gray-300 mb-1">Message (optional)</label>
        <textarea className={inputCls} rows={3} maxLength={500} value={form.text} onChange={set("text")} placeholder="Friendly or competitive? Who pays the court? Anything else…" />
      </div>

      <div className="flex justify-end">
        <button type="submit" disabled={saving} className="px-6 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold disabled:opacity-50">
          {saving ? "Posting…" : "Post challenge"}
        </button>
      </div>
    </form>
  );
};

FeedComposer.propTypes = { onCreated: PropTypes.func.isRequired };
export default FeedComposer;
