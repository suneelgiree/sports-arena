import { useCallback, useEffect, useState } from "react";
import PropTypes from "prop-types";
import axios from "axios";
import { format } from "date-fns";
import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { API_BASE_URL } from "../../config/api";
import DateStrip from "../../client/components/DateStrip";

const auth = () => ({ headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } });
const pad = (n) => String(n).padStart(2, "0");
const niceDay = (d) => format(new Date(`${d}T00:00:00`), "EEE d MMM");

const STATE = {
  free: { label: "Free", cls: "bg-emerald-600/25 text-emerald-300" },
  past: { label: "Passed", cls: "bg-slate-700 text-gray-400" },
  app: { label: "Player (online)", cls: "bg-blue-600/30 text-blue-200" },
  phone: { label: "Phone / walk-in", cls: "bg-amber-600/30 text-amber-200" },
  own: { label: "Own use", cls: "bg-purple-600/30 text-purple-200" },
  block: { label: "Blocked", cls: "bg-red-600/30 text-red-200" },
};
const SKIP_TEXT = {
  past: "this time has already passed",
  player_booking: "a player has booked it",
  already_held: "already reserved",
  just_taken: "someone booked it a moment ago",
};
const TYPES = [
  { key: "phone", title: "Phone / walk-in booking", text: "Someone called or came in. Reserve the hour for them." },
  { key: "own", title: "Own use", text: "You (or your team) are playing. No payment counted." },
  { key: "block", title: "Block – closed", text: "Maintenance, event, holiday… Players cannot book it." },
];

const Modal = ({ title, onClose, children }) => (
  <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 px-4" onClick={onClose}>
    <div role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()} className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-blue-900/50 bg-slate-900 p-6 text-white">
      <h2 className="mb-4 text-2xl font-bold">{title}</h2>
      {children}
    </div>
  </div>
);
Modal.propTypes = { title: PropTypes.string, onClose: PropTypes.func, children: PropTypes.node };

const OwnerSchedule = () => {
  const [arenas, setArenas] = useState([]);
  const [arenaId, setArenaId] = useState("");
  const [date, setDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [hold, setHold] = useState(null); // hold form state
  const [cancel, setCancel] = useState(null); // { booking, reason }
  const [result, setResult] = useState(null); // { body, last } after a hold with conflicts
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    axios.get(`${API_BASE_URL}/api/arenas/owner`, auth())
      .then((r) => { setArenas(r.data.arenas); if (r.data.arenas[0]) setArenaId(r.data.arenas[0]._id); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const load = useCallback(async () => {
    if (!arenaId) return;
    try {
      const r = await axios.get(`${API_BASE_URL}/api/owner/schedule`, { ...auth(), params: { arena: arenaId, date } });
      setData(r.data);
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not load the schedule.");
    }
  }, [arenaId, date]);

  useEffect(() => { setResult(null); load(); }, [load]);

  const openHold = (type, start, end) => {
    const a = data.arena;
    setHold({ type, startHour: start ?? a.openingHour, endHour: end ?? (start !== undefined ? start + 1 : a.openingHour + 1), customerName: "", customerPhone: "", amount: "", note: "", repeatWeeks: 1 });
  };

  const sendHold = async (extra = {}, body = null) => {
    const payload = body || {
      arenaId, date, type: hold.type, startTime: `${pad(hold.startHour)}:00`, endTime: `${pad(hold.endHour)}:00`,
      customerName: hold.customerName, customerPhone: hold.customerPhone, amount: hold.amount, note: hold.note, repeatWeeks: hold.repeatWeeks,
    };
    setBusy(true);
    try {
      const r = await axios.post(`${API_BASE_URL}/api/owner/holds`, { ...payload, ...extra }, auth());
      const { created, skipped, cancelled } = r.data;
      toast.success(`${created} hour${created === 1 ? "" : "s"} reserved${cancelled.length ? ` · ${cancelled.length} player booking(s) cancelled` : ""}.`);
      setResult(skipped.length || cancelled.length ? { skipped, cancelled, payload } : null);
      setHold(null);
      load();
    } catch (err) {
      const d = err.response?.data;
      if (err.response?.status === 409 && d?.skipped) {
        setResult({ skipped: d.skipped, cancelled: [], payload });
        setHold(null);
      } else toast.error(d?.message || "Could not save. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const release = async (b, scope) => {
    if (!window.confirm(scope === "series" ? "Release ALL hours of this booking (including later weeks)?" : "Release this hour so players can book it again?")) return;
    try {
      const r = await axios.delete(`${API_BASE_URL}/api/owner/holds/${b._id}`, { ...auth(), params: { scope } });
      toast.success(`${r.data.released} hour(s) released.`);
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not release.");
    }
  };

  const sendCancel = async () => {
    setBusy(true);
    try {
      await axios.patch(`${API_BASE_URL}/api/owner/bookings/${cancel.booking._id}/cancel`, { reason: cancel.reason }, auth());
      toast.success("Booking cancelled. The player will see your reason.");
      setCancel(null);
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not cancel.");
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <p className="p-10 text-gray-300" role="status">Loading…</p>;
  if (!arenas.length) return <div className="p-10 text-white"><h1 className="text-3xl font-bold">Schedule</h1><p className="mt-3 text-gray-300">Add an arena first, then you can manage its hours here.</p></div>;

  const a = data?.arena;
  const hours = a ? Array.from({ length: a.closingHour - a.openingHour }, (_, i) => a.openingHour + i) : [];
  const playerClash = result?.skipped.filter((s) => s.reason === "player_booking") || [];

  return (
    <div className="mx-auto max-w-4xl p-6 text-white">
      <ToastContainer position="top-right" theme="dark" />
      <h1 className="text-3xl font-bold">Schedule</h1>
      <p className="mt-1 text-gray-300">Someone phoned or walked in? Reserve the hour here so nobody can book it online. Need to close the arena? Block it.</p>

      <div className="mt-5 flex flex-wrap items-end gap-4">
        <div>
          <label htmlFor="arenaSel" className="field-label">Arena</label>
          <select id="arenaSel" className="field !w-auto min-w-[220px]" value={arenaId} onChange={(e) => setArenaId(e.target.value)}>
            {arenas.map((x) => <option key={x._id} value={x._id}>{x.name}</option>)}
          </select>
        </div>
        {a && <button onClick={() => openHold("block")} className="btn btn--danger">Block a whole day / several hours</button>}
      </div>

      <div className="mt-5"><DateStrip value={date} onChange={(d) => d && setDate(d)} days={14} /></div>

      {result && (
        <div className="surface-pad mt-5 border-amber-500/40" data-testid="hold-result">
          <p className="font-semibold text-amber-300">Some hours were not added</p>
          <ul className="mt-2 space-y-1 text-sm text-gray-200">
            {result.skipped.map((s, i) => (
              <li key={i}>
                {niceDay(s.date)} {s.startTime} – {SKIP_TEXT[s.reason] || s.reason}
                {s.booking?.playerName && <> · <b>{s.booking.playerName}</b>{s.booking.playerPhone && <> · <a className="underline text-blue-300" href={`tel:${s.booking.playerPhone}`}>{s.booking.playerPhone}</a></>}</>}
              </li>
            ))}
          </ul>
          {playerClash.length > 0 && result.payload.type === "block" && (
            <div className="mt-4 rounded-lg bg-red-900/20 p-3">
              <p className="text-sm text-gray-100">Players have booked {playerClash.length} of these hours. You can call them first. If you still need to close, their bookings can be cancelled – they will see your reason.</p>
              <button
                className="btn btn--danger btn--sm mt-3"
                onClick={() => window.confirm(`Cancel ${playerClash.length} player booking(s) and block these hours?`) && sendHold({ cancelConflicts: true }, result.payload)}
              >
                Cancel their bookings and block anyway
              </button>
            </div>
          )}
          <button className="btn btn--quiet btn--sm mt-3" onClick={() => setResult(null)}>Dismiss</button>
        </div>
      )}

      <div className="mt-6 overflow-hidden rounded-2xl border border-slate-700/60">
        <div className="bg-slate-900/70 px-4 py-3 font-semibold">{a ? `${a.name} · ${niceDay(date)}` : "…"}</div>
        {!data ? <p className="p-4 text-gray-300">Loading…</p> : (
          <ul className="divide-y divide-slate-800" data-testid="schedule-list">
            {data.slots.map((s) => {
              const st = STATE[s.state];
              const b = s.booking;
              const h = parseInt(s.startTime, 10);
              return (
                <li key={s.startTime} data-testid={`row-${s.startTime}`} className="flex flex-wrap items-center gap-3 px-4 py-3">
                  <span className="w-28 font-semibold">{s.startTime} – {s.endTime}</span>
                  <span className={`rounded-full px-3 py-1 text-xs font-semibold ${st.cls}`}>{st.label}</span>
                  <div className="min-w-0 flex-1 text-sm text-gray-200">
                    {s.state === "app" && <>{b.playerName}{b.playerPhone && <> · <a className="underline text-blue-300" href={`tel:${b.playerPhone}`}>{b.playerPhone}</a></>} · Rs {b.amount}</>}
                    {s.state === "phone" && <>{b.customerName}{b.customerPhone && <> · {b.customerPhone}</>} · Rs {b.amount}{b.note && <> · {b.note}</>}</>}
                    {s.state === "own" && <>{b.customerName}{b.note && <> · {b.note}</>}</>}
                    {s.state === "block" && <>{b.note || "Closed"}</>}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {s.state === "free" && (<>
                      <button className="btn btn--primary btn--sm" onClick={() => openHold("phone", h)}>Phone booking</button>
                      <button className="btn btn--quiet btn--sm" onClick={() => openHold("own", h)}>Own use</button>
                      <button className="btn btn--danger btn--sm" onClick={() => openHold("block", h)}>Block</button>
                    </>)}
                    {["phone", "own", "block"].includes(s.state) && b.status === "upcoming" && (<>
                      <button className="btn btn--quiet btn--sm" onClick={() => release(b, "one")}>Release hour</button>
                      {b.holdGroup && <button className="btn btn--quiet btn--sm" onClick={() => release(b, "series")}>Release whole booking</button>}
                    </>)}
                    {s.state === "app" && b.status === "upcoming" && <button className="btn btn--danger btn--sm" onClick={() => setCancel({ booking: b, reason: "" })}>Cancel booking</button>}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {hold && a && (
        <Modal title="Reserve or block hours" onClose={() => setHold(null)}>
          <form onSubmit={(e) => { e.preventDefault(); sendHold(); }} className="space-y-4">
            <div className="space-y-2" role="radiogroup" aria-label="What is this?">
              {TYPES.map((t) => (
                <label key={t.key} className={`flex cursor-pointer gap-3 rounded-xl border p-3 ${hold.type === t.key ? "border-blue-400 bg-blue-900/30" : "border-slate-700"}`}>
                  <input type="radio" name="holdType" checked={hold.type === t.key} onChange={() => setHold({ ...hold, type: t.key })} className="mt-1" />
                  <span><b>{t.title}</b><span className="block text-sm text-gray-300">{t.text}</span></span>
                </label>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="hs" className="field-label">From</label>
                <select id="hs" className="field" value={hold.startHour} onChange={(e) => { const v = +e.target.value; setHold({ ...hold, startHour: v, endHour: Math.max(hold.endHour, v + 1) }); }}>
                  {hours.map((x) => <option key={x} value={x}>{pad(x)}:00</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="he" className="field-label">Until</label>
                <select id="he" className="field" value={hold.endHour} onChange={(e) => setHold({ ...hold, endHour: +e.target.value })}>
                  {hours.filter((x) => x >= hold.startHour).map((x) => <option key={x} value={x + 1}>{pad(x + 1)}:00</option>)}
                </select>
              </div>
            </div>
            {hold.type === "phone" && (
              <div className="grid gap-3 sm:grid-cols-2">
                <div><label htmlFor="cn" className="field-label">Customer name *</label><input id="cn" className="field" value={hold.customerName} maxLength={60} onChange={(e) => setHold({ ...hold, customerName: e.target.value })} /></div>
                <div><label htmlFor="cp" className="field-label">Phone</label><input id="cp" className="field" value={hold.customerPhone} maxLength={20} onChange={(e) => setHold({ ...hold, customerPhone: e.target.value })} /></div>
                <div className="sm:col-span-2"><label htmlFor="am" className="field-label">Total price (Rs)</label><input id="am" type="number" min="0" className="field" placeholder={`Leave empty for Rs ${a.pricePerHour * (hold.endHour - hold.startHour)}`} value={hold.amount} onChange={(e) => setHold({ ...hold, amount: e.target.value })} /></div>
              </div>
            )}
            <div>
              <label htmlFor="nt" className="field-label">{hold.type === "block" ? "Reason (players will see it if their booking is cancelled)" : "Note (optional)"}</label>
              <input id="nt" className="field" maxLength={200} value={hold.note} placeholder={hold.type === "block" ? "e.g. Floor repair" : ""} onChange={(e) => setHold({ ...hold, note: e.target.value })} />
            </div>
            <div>
              <label htmlFor="rw" className="field-label">Repeat</label>
              <select id="rw" className="field" value={hold.repeatWeeks} onChange={(e) => setHold({ ...hold, repeatWeeks: +e.target.value })}>
                <option value={1}>Only on {niceDay(date)}</option>
                {[2, 3, 4, 6, 8, 12].map((n) => <option key={n} value={n}>Every week for {n} weeks</option>)}
              </select>
            </div>
            <div className="flex justify-end gap-3">
              <button type="button" className="btn btn--quiet" onClick={() => setHold(null)}>Cancel</button>
              <button type="submit" disabled={busy} className="btn btn--primary">{busy ? "Saving…" : "Save"}</button>
            </div>
          </form>
        </Modal>
      )}

      {cancel && (
        <Modal title="Cancel a player's booking" onClose={() => setCancel(null)}>
          <p className="text-gray-200">{cancel.booking.playerName} booked {cancel.booking.startTime} – {cancel.booking.endTime}.</p>
          {cancel.booking.playerPhone && <p className="mt-1 text-sm text-amber-200">Please call them first: <a className="underline" href={`tel:${cancel.booking.playerPhone}`}>{cancel.booking.playerPhone}</a></p>}
          <label htmlFor="cr" className="field-label mt-4">Reason (the player will see this) *</label>
          <input id="cr" className="field" maxLength={200} value={cancel.reason} onChange={(e) => setCancel({ ...cancel, reason: e.target.value })} placeholder="e.g. Power cut, sorry" />
          <div className="mt-5 flex justify-end gap-3">
            <button className="btn btn--quiet" onClick={() => setCancel(null)}>Keep booking</button>
            <button disabled={busy || cancel.reason.trim().length < 3} className="btn btn--danger" onClick={sendCancel}>Cancel booking</button>
          </div>
        </Modal>
      )}
    </div>
  );
};

export default OwnerSchedule;
