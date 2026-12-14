import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import axios from "axios";
import { format } from "date-fns";
import { toast, ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { API_BASE_URL } from "../../config/api";
import PostMatchModal from "../components/PostMatchModal";
import SportBadge from "../components/SportBadge";
import EmptyState from "../components/EmptyState";
import ArenaImage from "../components/ArenaImage";
import { IMG } from "../../config/images";

const TABS = [
  { key: "upcoming", label: "Upcoming" },
  { key: "current", label: "Playing now" },
  { key: "completed", label: "Past" },
];
const authHeaders = () => ({ headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } });
const niceDate = (d) => format(new Date(String(d).slice(0, 10) + "T00:00:00"), "EEE d MMM yyyy");

const MyBooking = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [bookings, setBookings] = useState({ completed: [], current: [], upcoming: [] });
  const [tab, setTab] = useState("upcoming");
  const [loading, setLoading] = useState(true);
  const [matchBooking, setMatchBooking] = useState(null);

  const load = useCallback(async () => {
    try {
      const res = await axios.get(`${API_BASE_URL}/api/booking`, authHeaders());
      setBookings(res.data);
      // arriving from the "Booking confirmed" screen: open the opponent form straight away
      const wanted = location.state?.postBookingId;
      if (wanted) {
        const b = res.data.upcoming.find((x) => x._id === wanted);
        if (b && !b.matchPost) setMatchBooking(b);
        window.history.replaceState({}, "");
      }
    } catch (err) {
      if (err.response?.status === 401) {
        localStorage.removeItem("token");
        navigate("/login");
      } else toast.error("We could not load your bookings.");
    } finally {
      setLoading(false);
    }
  }, [location.state, navigate]);

  useEffect(() => { load(); }, [load]);

  const cancel = async (id) => {
    if (!window.confirm("Cancel this booking? The slot becomes free for other players.")) return;
    try {
      await axios.patch(`${API_BASE_URL}/api/booking/cancel/${id}`, {}, authHeaders());
      setBookings((p) => ({ ...p, upcoming: p.upcoming.filter((b) => b._id !== id) }));
      toast.success("Booking cancelled.");
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not cancel the booking.");
    }
  };

  const card = (b) => {
    const mp = b.matchPost && b.matchPost.status !== "closed" ? b.matchPost : null;
    return (
      <article key={b._id} className="surface-pad flex flex-col gap-4 sm:flex-row" data-testid="booking-card">
        <div className="h-28 w-full sm:w-40 shrink-0 overflow-hidden rounded-xl bg-slate-800">
          <ArenaImage arena={b.arena} alt="" className="h-full w-full object-cover" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-lg font-semibold text-white">{b.arena?.name || "Arena no longer listed"}</h3>
            <SportBadge sport={b.arena?.sport} />
          </div>
          <p className="mt-1 text-gray-300 text-sm">{b.arena?.location}</p>
          <p className="mt-2 text-emerald-300 font-semibold">{niceDate(b.bookingDate)} · {b.startTime} – {b.endTime}</p>
          <p className="text-gray-200 text-sm">Total Rs {b.totalAmount}</p>

          <div className="mt-4 flex flex-wrap gap-2">
            {tab === "upcoming" && (
              <>
                {mp ? (
                  <button onClick={() => navigate("/my-matches")} className="btn btn--game btn--sm">
                    {mp.status === "matched" ? "Opponent confirmed ✓" : "Looking for opponent… (view)"}
                  </button>
                ) : (
                  <button onClick={() => setMatchBooking(b)} className="btn btn--game btn--sm">Find opponent</button>
                )}
                <button onClick={() => cancel(b._id)} className="btn btn--danger btn--sm">Cancel booking</button>
              </>
            )}
            {tab === "completed" && b.arena?._id && (
              <Link to={`/arena/${b.arena._id}`} className="btn btn--outline btn--sm">How was it? Leave a review</Link>
            )}
            {b.arena?._id && tab !== "completed" && <Link to={`/arena/${b.arena._id}`} className="btn btn--quiet btn--sm">View arena</Link>}
          </div>
        </div>
      </article>
    );
  };

  const list = bookings[tab] || [];
  const empty = {
    upcoming: { title: "No upcoming games", text: "Book a court and it will show up here.", action: <Link to="/arenas" className="btn btn--primary">Find an arena</Link> },
    current: { title: "Nothing in progress", text: "Games that are being played right now appear here." },
    completed: { title: "No past games yet", text: "After you play, you can leave a review here." },
  }[tab];

  return (
    <div className="page">
      <ToastContainer position="top-right" theme="dark" />
      <main className="page-inner max-w-4xl">
        <h1 className="page-title text-center">My bookings</h1>

        <div className="mt-6 mb-8 flex flex-wrap justify-center gap-2" role="tablist">
          {TABS.map((t) => (
            <button key={t.key} role="tab" aria-selected={tab === t.key} onClick={() => setTab(t.key)} className={`tab ${tab === t.key ? "tab--on" : "tab--off"}`}>
              {t.label} <span className="ml-2 opacity-80">({bookings[t.key]?.length || 0})</span>
            </button>
          ))}
        </div>

        {loading ? (
          <div className="space-y-4" aria-busy="true">{[0, 1].map((i) => <div key={i} className="h-40 rounded-2xl bg-slate-800/60 animate-pulse" />)}</div>
        ) : list.length ? (
          <div className="space-y-5">{list.map(card)}</div>
        ) : (
          <EmptyState image={IMG.empty.bookings} {...empty} />
        )}
      </main>

      {matchBooking && (
        <PostMatchModal
          booking={matchBooking}
          onClose={() => setMatchBooking(null)}
          onCreated={(post) => {
            setBookings((prev) => ({
              ...prev,
              upcoming: prev.upcoming.map((b) => (b._id === matchBooking._id ? { ...b, matchPost: { _id: post._id, status: post.status } } : b)),
            }));
            setMatchBooking(null);
          }}
        />
      )}
    </div>
  );
};

export default MyBooking;
