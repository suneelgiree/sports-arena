import { useState, useEffect, useCallback } from "react";
import axios from "axios";
import { useParams, useNavigate, Link } from "react-router-dom";
import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { format } from "date-fns";
import { API_BASE_URL } from "../../config/api";
import DateStrip from "../components/DateStrip";
import Stepper from "../components/Stepper";
import Rating from "../components/Rating";
import SportBadge from "../components/SportBadge";
import EmptyState from "../components/EmptyState";
import ArenaImage from "../components/ArenaImage";

const todayLocal = () => format(new Date(), "yyyy-MM-dd");
const STEPS = ["Choose a date", "Choose a time", "Confirm"];
const GROUPS = [
  { label: "Morning", test: (h) => h < 12 },
  { label: "Afternoon", test: (h) => h >= 12 && h < 17 },
  { label: "Evening", test: (h) => h >= 17 },
];
const hourOf = (t) => parseInt(t.split(":")[0], 10);
const niceDate = (d) => format(new Date(`${d}T00:00:00`), "EEE d MMM yyyy");

const BookArena = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [arena, setArena] = useState(null);
  const [arenaError, setArenaError] = useState(null);
  const [date, setDate] = useState(todayLocal());
  const [slots, setSlots] = useState([]);
  const [slotsLoading, setSlotsLoading] = useState(true);
  const [slotsError, setSlotsError] = useState(null);
  const [chosen, setChosen] = useState(null); // { startTime, endTime }
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(null); // confirmed booking

  useEffect(() => {
    axios.get(`${API_BASE_URL}/api/arena/${id}`).then((r) => setArena(r.data))
      .catch(() => setArenaError("We could not load this arena."));
  }, [id]);

  const loadSlots = useCallback(async (d) => {
    setSlotsLoading(true);
    setSlotsError(null);
    try {
      const res = await axios.get(`${API_BASE_URL}/api/available-slots`, { params: { arena: id, bookingDate: d } });
      setSlots(res.data.slots || []);
    } catch {
      setSlots([]);
      setSlotsError("We could not load the time slots. Please try again.");
    } finally {
      setSlotsLoading(false);
    }
  }, [id]);

  useEffect(() => { loadSlots(date); }, [date, loadSlots]);

  const pickDate = (d) => {
    // the browser fires a change per typed digit of the year; ignore until it is a real date
    if (!d || Number(d.slice(0, 4)) < 2000) return;
    if (d < todayLocal()) return toast.error("You cannot choose a past date.");
    setChosen(null);
    setDate(d);
  };

  const confirm = async () => {
    if (!chosen) return;
    const token = localStorage.getItem("token");
    if (!token) {
      toast.info("Please log in to book this slot.");
      return setTimeout(() => navigate("/login"), 1200);
    }
    setSaving(true);
    try {
      const res = await axios.post(`${API_BASE_URL}/api/book/${id}`,
        { bookingDate: date, startTime: chosen.startTime, endTime: chosen.endTime },
        { headers: { Authorization: `Bearer ${token}` } });
      setDone({ ...chosen, date, bookingId: res.data.bookingId, total: arena.pricePerHour });
      window.scrollTo({ top: 0 });
    } catch (err) {
      const status = err.response?.status;
      if (status === 401 || status === 403) {
        toast.error("Please log in as a player to book.");
        setTimeout(() => navigate("/login"), 1500);
      } else if (status === 409) {
        toast.error("Someone just booked that slot. Please choose another time.");
        setChosen(null);
        loadSlots(date);
      } else {
        toast.error(err.response?.data?.message || "We could not complete your booking. Please try again.");
      }
    } finally {
      setSaving(false);
    }
  };

  if (arenaError) return <div className="page page-inner"><EmptyState icon="⚠️" title={arenaError} action={<Link to="/arenas" className="btn btn--primary">Browse arenas</Link>} /></div>;
  if (!arena) return <div className="page flex items-center justify-center"><p className="text-gray-300" role="status">Loading…</p></div>;

  // ---------- after booking: peak moment, so offer the natural next step ----------
  if (done) {
    return (
      <div className="page">
        <div className="page-inner max-w-2xl">
          <div className="surface-pad text-center py-10" role="status">
            <div className="text-5xl" aria-hidden>🎉</div>
            <h1 className="page-title mt-3">Booking confirmed!</h1>
            <p className="mt-2 text-gray-200 text-lg">{arena.name}</p>
            <p className="text-emerald-300 font-semibold text-lg">{niceDate(done.date)} · {done.startTime} – {done.endTime}</p>
            <p className="text-gray-300 mt-1">Total Rs {done.total}</p>

            <div className="mt-8 rounded-xl border border-emerald-500/40 bg-emerald-900/20 p-5 text-left">
              <p className="text-white font-semibold">Have a team but no opponent?</p>
              <p className="text-gray-200 text-sm mt-1">Post this game now and teams near you can ask to play you.</p>
              <button onClick={() => navigate("/mybooking", { state: { postBookingId: done.bookingId } })} className="btn btn--game btn--lg btn--block mt-4">
                Find an opponent for this game
              </button>
            </div>
            <div className="mt-4 flex flex-col sm:flex-row gap-3 justify-center">
              <Link to="/mybooking" className="btn btn--quiet">View my bookings</Link>
              <Link to="/arenas" className="btn btn--quiet">Back to arenas</Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const free = slots.filter((s) => s.status === "available").length;

  const Summary = (
    <div className="surface-pad space-y-4">
      <div className="flex gap-3">
        <ArenaImage arena={arena} alt="" className="h-16 w-16 rounded-lg object-cover" />
        <div className="min-w-0">
          <p className="font-semibold text-white truncate">{arena.name}</p>
          <p className="text-sm text-gray-300 truncate">{arena.location}</p>
          <div className="mt-1 flex items-center gap-2"><SportBadge sport={arena.sport} /><Rating avg={arena.avgRating} count={arena.reviewCount} /></div>
        </div>
      </div>
      <dl className="space-y-2 border-t border-slate-700/60 pt-4 text-sm">
        <div className="flex justify-between"><dt className="text-gray-300">Date</dt><dd className="text-white font-medium">{niceDate(date)}</dd></div>
        <div className="flex justify-between"><dt className="text-gray-300">Time</dt><dd className="text-white font-medium">{chosen ? `${chosen.startTime} – ${chosen.endTime}` : "Not chosen yet"}</dd></div>
        <div className="flex justify-between border-t border-slate-700/60 pt-3 text-base"><dt className="text-gray-200">Total</dt><dd className="text-2xl font-bold text-white" data-testid="total">{chosen ? `Rs ${arena.pricePerHour}` : "—"}</dd></div>
      </dl>
      <button onClick={confirm} disabled={!chosen || saving} className="btn btn--primary btn--lg btn--block">
        {saving ? "Booking…" : chosen ? "Confirm booking" : "Choose a time to continue"}
      </button>
      <ul className="space-y-1 text-xs text-gray-300">
        <li>✓ Confirmed instantly</li>
        <li>✓ Cancel any time before your game starts</li>
        <li>✓ No online payment needed to book</li>
      </ul>
    </div>
  );

  return (
    <div className="page">
      <ToastContainer position="top-right" theme="dark" />
      <main className="page-inner pb-12">
        <Link to={`/arena/${id}`} className="btn btn--quiet btn--sm mb-5">← Back to arena</Link>
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <h1 className="page-title">Book {arena.name}</h1>
          <Stepper steps={STEPS} current={chosen ? 2 : 1} />
        </div>

        <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
          <div className="space-y-8 min-w-0">
            <section aria-labelledby="s1">
              <h2 id="s1" className="text-lg font-semibold text-white mb-3">1 · Choose a date</h2>
              <DateStrip value={date} onChange={pickDate} />
            </section>

            <section aria-labelledby="s2">
              <h2 id="s2" className="text-lg font-semibold text-white mb-1">2 · Choose a time</h2>
              <p className="text-sm text-gray-300 mb-4" aria-live="polite">
                {slotsLoading ? "Checking availability…" : `${free} free hour${free === 1 ? "" : "s"} on ${niceDate(date)}`}
              </p>

              {slotsError ? (
                <EmptyState icon="⚠️" title="Could not load times" text={slotsError} action={<button onClick={() => loadSlots(date)} className="btn btn--primary">Try again</button>} />
              ) : slotsLoading ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3" aria-busy="true">{Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-14 rounded-xl bg-slate-800 animate-pulse" />)}</div>
              ) : slots.length === 0 ? (
                <EmptyState title="No times set up for this day" text="Please choose another date." />
              ) : (
                <div className="space-y-5">
                  {free === 0 && <p className="rounded-lg bg-amber-900/20 border border-amber-500/30 p-3 text-amber-200 text-sm">Nothing free on this day – please pick another date above.</p>}
                  {GROUPS.map((g) => {
                    const list = slots.filter((s) => g.test(hourOf(s.startTime)));
                    if (!list.length) return null;
                    return (
                      <div key={g.label}>
                        <p className="mb-2 text-sm font-medium text-gray-200">{g.label}</p>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                          {list.map((s) => {
                            const ok = s.status === "available";
                            const on = chosen?.startTime === s.startTime;
                            return (
                              <button
                                key={s.startTime}
                                data-testid={`slot-${s.startTime}`}
                                disabled={!ok}
                                aria-pressed={on}
                                onClick={() => setChosen({ startTime: s.startTime, endTime: s.endTime })}
                                className={`min-h-[56px] rounded-xl border px-3 py-2 text-left transition ${
                                  on ? "border-blue-300 bg-blue-600 text-white shadow-lg shadow-blue-900/40"
                                  : ok ? "border-slate-600 bg-slate-900/60 text-white hover:border-blue-400"
                                  : "border-slate-800 bg-slate-900/30 text-gray-500 cursor-not-allowed"
                                }`}
                              >
                                <span className={`block font-semibold ${ok ? "" : "line-through"}`}>{s.startTime} – {s.endTime}</span>
                                <span className="block text-xs">{ok ? (on ? "Selected" : `Rs ${s.price}`) : s.reason === "past" ? "Time passed" : s.reason === "blocked" ? "Unavailable" : "Booked"}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>

          <aside className="hidden lg:block lg:sticky lg:top-24 self-start">{Summary}</aside>
          <div className="lg:hidden">{Summary}</div>
        </div>
      </main>
    </div>
  );
};

export default BookArena;
