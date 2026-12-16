import { useCallback, useEffect, useState } from "react";
import PropTypes from "prop-types";
import axios from "axios";
import { format } from "date-fns";
import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { API_BASE_URL } from "../../config/api";

const auth = () => ({ headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } });
const ID_LABEL = { citizenship: "Citizenship certificate", national_id: "National ID", passport: "Passport", driving_license: "Driving licence" };
const PROOF_LABEL = { pan_vat: "PAN / VAT certificate", company_registration: "Company registration", lease_or_ownership: "Land ownership / lease", municipality_permit: "Municipality permit" };
const FILE_LABEL = { idFront: "ID – front", idBack: "ID – back", proofFile: "Ownership proof", selfie: "Selfie with ID" };
const TABS = [["pending", "Waiting"], ["approved", "Approved"], ["rejected", "Rejected"], ["all", "All"]];
const CHIP = { pending: "bg-amber-500/20 text-amber-300", approved: "bg-emerald-500/20 text-emerald-300", rejected: "bg-red-500/20 text-red-300" };

// Documents need the admin's login, so they are downloaded as blobs and shown from memory.
const Doc = ({ id, kind }) => {
  const [doc, setDoc] = useState({ url: null, pdf: false, error: false });
  useEffect(() => {
    let url;
    axios.get(`${API_BASE_URL}/api/admin/verifications/${id}/file/${kind}`, { ...auth(), responseType: "blob" })
      .then((r) => { url = URL.createObjectURL(r.data); setDoc({ url, pdf: r.data.type === "application/pdf", error: false }); })
      .catch(() => setDoc({ url: null, pdf: false, error: true }));
    return () => url && URL.revokeObjectURL(url);
  }, [id, kind]);
  return (
    <figure className="rounded-xl border border-slate-700 bg-black/30 p-3">
      <figcaption className="mb-2 text-sm font-semibold text-gray-200">{FILE_LABEL[kind]}</figcaption>
      {doc.error ? <p className="text-sm text-red-300">Could not load.</p>
        : !doc.url ? <p className="text-sm text-gray-400">Loading…</p>
        : doc.pdf ? <a href={doc.url} target="_blank" rel="noreferrer" className="btn btn--outline btn--sm">Open PDF ↗</a>
        : <a href={doc.url} target="_blank" rel="noreferrer"><img src={doc.url} alt={FILE_LABEL[kind]} className="max-h-64 w-full rounded object-contain" /></a>}
    </figure>
  );
};
Doc.propTypes = { id: PropTypes.string.isRequired, kind: PropTypes.string.isRequired };

const VerifyOwners = () => {
  const [tab, setTab] = useState("pending");
  const [list, setList] = useState([]);
  const [counts, setCounts] = useState({});
  const [open, setOpen] = useState(null); // detail
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const r = await axios.get(`${API_BASE_URL}/api/admin/verifications`, { ...auth(), params: { status: tab } });
      setList(r.data.verifications);
      setCounts(r.data.counts || {});
    } catch { toast.error("Could not load the list."); }
  }, [tab]);
  useEffect(() => { load(); }, [load]);

  const show = async (id) => {
    try { setReason(""); setOpen((await axios.get(`${API_BASE_URL}/api/admin/verifications/${id}`, auth())).data); }
    catch { toast.error("Could not open this request."); }
  };

  const decide = async (action) => {
    if (action === "approve" && !window.confirm(`Approve ${open.owner.name}? Their arenas will become visible to players.`)) return;
    setBusy(true);
    try {
      await axios.patch(`${API_BASE_URL}/api/admin/verifications/${open._id}`, { action, reason }, auth());
      toast.success(action === "approve" ? "Owner approved." : "Owner rejected – they can see your reason.");
      setOpen(null);
      load();
    } catch (err) { toast.error(err.response?.data?.message || "Could not save the decision."); }
    finally { setBusy(false); }
  };

  return (
    <div className="mx-auto max-w-5xl p-6 text-white">
      <ToastContainer position="top-right" theme="dark" />
      <h1 className="text-3xl font-bold">Owner verification</h1>
      <p className="mt-1 text-gray-300">Check the ID and the ownership proof, then approve or reject. Approved owners can list arenas. Documents are private – please do not download or share them.</p>

      <div className="mt-5 flex flex-wrap gap-2" role="tablist">
        {TABS.map(([k, label]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`tab ${tab === k ? "tab--on" : "tab--off"}`}>
            {label}{k !== "all" && <span className="ml-2 opacity-80">({counts[k] || 0})</span>}
          </button>
        ))}
      </div>

      <div className="mt-5 space-y-3" data-testid="verification-list">
        {list.length === 0 && <p className="surface-pad text-gray-300">Nothing here.</p>}
        {list.map((v) => (
          <div key={v._id} className="surface-pad flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-semibold">{v.owner?.name} <span className={`ml-2 rounded-full px-2 py-0.5 text-xs ${CHIP[v.status]}`}>{v.status}</span></p>
              <p className="text-sm text-gray-300">{v.owner?.email} · {v.owner?.phoneNumber}</p>
              <p className="text-sm text-gray-400">{ID_LABEL[v.idType]} · sent {format(new Date(v.submittedAt), "d MMM yyyy, h:mm a")}{v.attempts > 1 && ` · attempt ${v.attempts}`}</p>
            </div>
            <button className="btn btn--primary btn--sm" onClick={() => show(v._id)}>{v.status === "pending" ? "Review" : "View"}</button>
          </div>
        ))}
      </div>

      {open && (
        <div className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-black/75 p-4" onClick={() => setOpen(null)}>
          <div role="dialog" aria-label="Review documents" onClick={(e) => e.stopPropagation()} className="my-6 w-full max-w-3xl rounded-2xl border border-blue-900/50 bg-slate-900 p-6">
            <div className="flex items-start justify-between gap-3">
              <h2 className="text-2xl font-bold">{open.owner?.name}</h2>
              <button className="btn btn--quiet btn--sm" onClick={() => setOpen(null)} aria-label="Close">✕</button>
            </div>
            <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
              <div><dt className="text-gray-400">Name written on the ID</dt><dd className="text-base font-semibold" data-testid="legal-name">{open.legalName}</dd></div>
              <div><dt className="text-gray-400">Account name</dt><dd className="text-base">{open.owner?.name}</dd></div>
              <div><dt className="text-gray-400">{ID_LABEL[open.idType]} number</dt><dd className="text-base font-mono" data-testid="id-number">{open.idNumber}</dd></div>
              <div><dt className="text-gray-400">Ownership proof</dt><dd className="text-base">{PROOF_LABEL[open.proofType]}</dd></div>
              <div><dt className="text-gray-400">Business / arena</dt><dd className="text-base">{open.businessName || "—"}</dd></div>
              <div><dt className="text-gray-400">Contact</dt><dd className="text-base">{open.owner?.phoneNumber} · {open.owner?.email}</dd></div>
            </dl>
            <p className="mt-3 rounded-lg bg-amber-900/20 p-3 text-sm text-amber-200">Check: the name matches, the photo is clear and not edited, the ID is not expired, and the proof is for an arena this person runs.</p>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {open.files.map((k) => <Doc key={k} id={open._id} kind={k} />)}
            </div>

            {open.status === "pending" ? (
              <div className="mt-6 border-t border-slate-700 pt-4">
                <label htmlFor="why" className="field-label">Reason (required if you reject – the owner will read it)</label>
                <input id="why" className="field" value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} placeholder="e.g. The ID photo is blurry – please upload a clearer one" />
                <div className="mt-4 flex flex-wrap justify-end gap-3">
                  <button disabled={busy || reason.trim().length < 5} className="btn btn--danger" onClick={() => decide("reject")}>Reject</button>
                  <button disabled={busy} className="btn btn--game" onClick={() => decide("approve")}>Approve owner</button>
                </div>
              </div>
            ) : (
              <p className="mt-6 border-t border-slate-700 pt-4 text-gray-300">
                Decision: <b className="capitalize">{open.status}</b>{open.reviewedAt && ` on ${format(new Date(open.reviewedAt), "d MMM yyyy")}`}{open.rejectionReason && ` – "${open.rejectionReason}"`}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default VerifyOwners;
