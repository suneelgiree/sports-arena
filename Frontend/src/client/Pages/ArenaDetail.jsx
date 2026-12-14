import { useEffect, useState, useCallback } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import axios from "axios";
import { FaMapMarkerAlt, FaArrowLeft, FaPhone, FaEnvelope } from "react-icons/fa";
import Footer from "../components/Footer";
import Review from "../components/Review";
import Rating from "../components/Rating";
import EmptyState from "../components/EmptyState";
import ArenaImage from "../components/ArenaImage";
import { IMG } from "../../config/images";
import SportBadge from "../components/SportBadge";
import { API_BASE_URL, getImageUrl } from "../../config/api";

const pad = (n) => String(n ?? 0).padStart(2, "0");

const ArenaDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [arena, setArena] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [photo, setPhoto] = useState(0);

  const fetchArenaData = useCallback(async () => {
    try {
      const [a, r] = await Promise.all([
        axios.get(`${API_BASE_URL}/api/arena/${id}`),
        axios.get(`${API_BASE_URL}/api/arena/${id}/reviews`),
      ]);
      setArena(a.data);
      setReviews(r.data || []);
    } catch (e) {
      setError(e.response?.status === 404 ? "This arena could not be found." : "We could not load this arena. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { fetchArenaData(); }, [fetchArenaData]);

  if (loading) return <div className="page flex items-center justify-center"><p className="text-gray-300" role="status">Loading arena…</p></div>;
  if (error || !arena) return (
    <div className="page page-inner">
      <EmptyState image={IMG.notFound} title={error || "Arena not found"} action={<Link to="/arenas" className="btn btn--primary">Browse arenas</Link>} />
    </div>
  );

  const images = arena.images || [];
  const book = () => navigate(`/book/${id}`);
  const reviewCount = arena.reviewCount ?? reviews.length;

  return (
    <div className="page flex flex-col">
      <main className="page-inner flex-1 pb-28 lg:pb-12">
        <button onClick={() => navigate(-1)} className="btn btn--quiet btn--sm mb-5"><FaArrowLeft aria-hidden /> Back</button>

        {/* 1 · Who/what (identity first, then proof) */}
        <header className="mb-6">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="page-title">{arena.name}</h1>
            <SportBadge sport={arena.sport} />
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-gray-200">
            <Rating avg={arena.avgRating} count={reviewCount} />
            {arena.location && <span className="flex items-center gap-1.5"><FaMapMarkerAlt className="text-blue-400" aria-hidden /> {arena.location}</span>}
            {arena.teamSize ? <span className="text-gray-300">{arena.teamSize} players per side</span> : null}
            <span className="text-gray-300">Open {pad(arena.openingHour ?? 6)}:00 – {pad(arena.closingHour ?? 22)}:00</span>
          </div>
        </header>

        <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
          <div className="space-y-8 min-w-0">
            {/* 2 · See it (one big photo + thumbnails) */}
            <section aria-label="Photos">
              <div className="aspect-[16/10] overflow-hidden rounded-2xl bg-slate-800">
                <ArenaImage arena={arena} index={photo} alt={`${arena.name} photo ${photo + 1}`} loading="eager" className="h-full w-full object-cover" />
              </div>
              {images.length > 1 && (
                <div className="mt-3 flex gap-3 overflow-x-auto pb-1">
                  {images.map((img, i) => (
                    <button key={img} onClick={() => setPhoto(i)} aria-label={`Show photo ${i + 1}`} aria-pressed={photo === i}
                      className={`h-20 w-28 shrink-0 overflow-hidden rounded-lg border-2 ${photo === i ? "border-blue-400" : "border-transparent opacity-80 hover:opacity-100"}`}>
                      <img src={getImageUrl(img)} alt="" className="h-full w-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </section>

            {/* 3 · About */}
            {arena.description && (
              <section>
                <h2 className="section-title">About this arena</h2>
                <p className="mt-3 text-gray-200 leading-relaxed whitespace-pre-line">{arena.description}</p>
              </section>
            )}

            {/* 4 · Proof from other players */}
            <section>
              <h2 className="section-title">Reviews</h2>
              <div className="mt-4">
                <Review arenaId={id} reviews={reviews} setReviews={setReviews} setError={setError} onReviewAdded={fetchArenaData} />
              </div>
            </section>
          </div>

          {/* The decision card: price → action → reassurance → contact */}
          <aside className="lg:sticky lg:top-24 self-start space-y-4">
            <div className="surface-pad">
              <p className="text-gray-300 text-sm">Price</p>
              <p className="text-white"><span className="text-3xl font-bold">Rs {arena.pricePerHour}</span><span className="text-gray-400"> / hour</span></p>
              <button onClick={book} className="btn btn--primary btn--lg btn--block mt-4">Check availability &amp; book</button>
              <ul className="mt-4 space-y-1.5 text-sm text-gray-300">
                <li>✓ Confirmed instantly</li>
                <li>✓ Cancel any time before your game starts</li>
                <li>✓ No online payment needed to book</li>
              </ul>
              <Link to="/feed" className="btn btn--outline btn--block mt-4">Looking for an opponent?</Link>
            </div>

            <div className="surface-pad space-y-3">
              <h2 className="text-lg font-semibold text-white">Contact the arena</h2>
              {arena.location && <p className="flex items-start gap-2 text-gray-200"><FaMapMarkerAlt className="mt-1 text-blue-400" aria-hidden />{arena.location}</p>}
              {arena.createdBy?.phoneNumber && <a href={`tel:${arena.createdBy.phoneNumber}`} className="flex items-center gap-2 text-gray-200 hover:text-white"><FaPhone className="text-emerald-400" aria-hidden />{arena.createdBy.phoneNumber}</a>}
              {arena.createdBy?.Email && <a href={`mailto:${arena.createdBy.Email}`} className="flex items-center gap-2 text-gray-200 hover:text-white break-all"><FaEnvelope className="text-purple-400" aria-hidden />{arena.createdBy.Email}</a>}
            </div>
          </aside>
        </div>
      </main>

      {/* Phones: the main action stays inside thumb reach */}
      <div className="lg:hidden fixed inset-x-0 bottom-0 z-40 border-t border-slate-700 bg-slate-950/95 backdrop-blur px-4 py-3 flex items-center justify-between gap-4">
        <p className="text-white leading-tight"><span className="text-xl font-bold">Rs {arena.pricePerHour}</span><span className="block text-xs text-gray-400">per hour</span></p>
        <button onClick={book} className="btn btn--primary btn--lg flex-1 max-w-[220px]">Book now</button>
      </div>

      <Footer />
    </div>
  );
};

export default ArenaDetail;
