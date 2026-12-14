import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import axios from "axios";
import { FaSearch, FaSlidersH } from "react-icons/fa";
import { API_BASE_URL } from "../../config/api";
import useSports from "../../config/useSports";
import ArenaCard from "../components/ArenaCard";
import EmptyState from "../components/EmptyState";
import { IMG, sportIcon } from "../../config/images";
import Footer from "../components/Footer";

const FindArenas = () => {
  const sports = useSports();
  const [params] = useSearchParams(); // lets the Home-page search arrive pre-filled
  const [f, setF] = useState({
    sport: params.get("sport") || "",
    searchTerm: "",
    location: params.get("location") || "",
    priceFrom: "",
    priceTo: "",
    sortByPrice: "asc",
  });
  const [showMore, setShowMore] = useState(false);
  const [arenas, setArenas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(async (filters) => {
    setLoading(true);
    setError(null);
    try {
      const res = await axios.get(`${API_BASE_URL}/api/arena`, { params: filters });
      setArenas(res.data.arenas);
    } catch {
      setError("We could not load the arenas. Please check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(f);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // sport and sorting apply instantly; text fields apply on Search / Enter
  const change = (patch, apply = false) => {
    const next = { ...f, ...patch };
    setF(next);
    if (apply) load(next);
  };
  const clear = () => {
    const next = { sport: "", searchTerm: "", location: "", priceFrom: "", priceTo: "", sortByPrice: "asc" };
    setF(next);
    load(next);
  };
  const submit = (e) => {
    e.preventDefault();
    load(f);
  };

  const filtered = f.sport || f.searchTerm || f.location || f.priceFrom || f.priceTo;

  return (
    <div className="page flex flex-col">
      <main className="page-inner flex-1">
        <header className="text-center mb-8">
          <h1 className="page-title">Find an arena</h1>
          <p className="page-sub mx-auto">Cricksal, futsal and more – compare prices and book your hour.</p>
        </header>

        <div className="flex flex-wrap justify-center gap-2 mb-6" role="group" aria-label="Sport">
          {[{ key: "", label: "All sports" }, ...sports].map((s) => (
            <button key={s.key || "all"} onClick={() => change({ sport: s.key }, true)} aria-pressed={f.sport === s.key} className={`tab ${f.sport === s.key ? "tab--on" : "tab--off"}`}>
              {s.key && <img src={sportIcon(s.key)} alt="" className="mr-2 h-5 w-5" />}
              {s.label}
            </button>
          ))}
        </div>

        <form onSubmit={submit} className="surface-pad mb-8 space-y-4" role="search">
          <div className="grid gap-3 md:grid-cols-[1fr_1fr_auto_auto]">
            <input className="field" placeholder="Arena name" aria-label="Arena name" value={f.searchTerm} onChange={(e) => change({ searchTerm: e.target.value })} />
            <input className="field" placeholder="Area or city" aria-label="Area or city" value={f.location} onChange={(e) => change({ location: e.target.value })} />
            <button type="button" onClick={() => setShowMore((v) => !v)} aria-expanded={showMore} className="btn btn--quiet"><FaSlidersH aria-hidden /> More filters</button>
            <button type="submit" className="btn btn--primary"><FaSearch aria-hidden /> Search</button>
          </div>
          {showMore && (
            <div className="grid gap-3 sm:grid-cols-3 border-t border-slate-700/60 pt-4">
              <div>
                <label className="field-label" htmlFor="pf">Price from (Rs / hour)</label>
                <input id="pf" type="number" min="0" className="field" value={f.priceFrom} onChange={(e) => change({ priceFrom: e.target.value })} />
              </div>
              <div>
                <label className="field-label" htmlFor="pt">Price up to (Rs / hour)</label>
                <input id="pt" type="number" min="0" className="field" value={f.priceTo} onChange={(e) => change({ priceTo: e.target.value })} />
              </div>
              <div>
                <label className="field-label" htmlFor="so">Sort by</label>
                <select id="so" className="field" value={f.sortByPrice} onChange={(e) => change({ sortByPrice: e.target.value }, true)}>
                  <option value="asc">Price: low to high</option>
                  <option value="desc">Price: high to low</option>
                </select>
              </div>
            </div>
          )}
        </form>

        {error ? (
          <EmptyState icon="⚠️" title="Something went wrong" text={error} action={<button onClick={() => load(f)} className="btn btn--primary">Try again</button>} />
        ) : loading ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true" aria-label="Loading arenas">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="surface overflow-hidden animate-pulse">
                <div className="aspect-[16/10] bg-slate-800" />
                <div className="p-4 space-y-3"><div className="h-5 w-2/3 rounded bg-slate-800" /><div className="h-4 w-1/3 rounded bg-slate-800" /><div className="h-9 rounded bg-slate-800" /></div>
              </div>
            ))}
          </div>
        ) : arenas.length === 0 ? (
          <EmptyState
            image={IMG.empty.search}
            title="No arenas match your search"
            text="Try another area, widen the price range, or look at all sports."
            action={filtered && <button onClick={clear} className="btn btn--primary">Clear filters</button>}
          />
        ) : (
          <>
            <p className="mb-4 text-sm text-gray-300" aria-live="polite">{arenas.length} arena{arenas.length === 1 ? "" : "s"} found</p>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {arenas.map((a) => <ArenaCard key={a._id} arena={a} />)}
            </div>
          </>
        )}
      </main>
      <Footer />
    </div>
  );
};

export default FindArenas;
