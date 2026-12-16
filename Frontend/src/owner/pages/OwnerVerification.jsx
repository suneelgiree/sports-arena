import { useState } from "react";
import PropTypes from "prop-types";
import axios from "axios";
import { format } from "date-fns";
import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { Link } from "react-router-dom";
import { API_BASE_URL } from "../../config/api";

const ID_TYPES = [
  { key: "citizenship", label: "Citizenship certificate" },
  { key: "national_id", label: "National ID card" },
  { key: "passport", label: "Passport" },
  { key: "driving_license", label: "Driving licence" },
];
const PROOF_TYPES = [
  { key: "pan_vat", label: "PAN / VAT certificate" },
  { key: "company_registration", label: "Company / business registration" },
  { key: "lease_or_ownership", label: "Land ownership or lease agreement for the arena" },
  { key: "municipality_permit", label: "Municipality / ward permit" },
];
const labelOf = (list, key) => list.find((x) => x.key === key)?.label || key;
const MAX_MB = 5;
const OK_TYPES = ["image/jpeg", "image/png", "image/webp", "application/pdf"];

// One file picker with a name + preview, so owners can see they chose the right picture
const FilePick = ({ id, label, hint, required, file, onChange }) => (
  <div>
    <label htmlFor={id} className="field-label">{label}{required && " *"}</label>
    <input
      id={id}
      type="file"
      accept="image/jpeg,image/png,image/webp,application/pdf"
      onChange={(e) => {
        const f = e.target.files?.[0];
        if (!f) return onChange(null);
        if (!OK_TYPES.includes(f.type)) { toast.error("Please choose a JPG, PNG, WEBP image or a PDF."); e.target.value = ""; return; }
        if (f.size > MAX_MB * 1024 * 1024) { toast.error(`That file is bigger than ${MAX_MB} MB. Please choose a smaller one.`); e.target.value = ""; return; }
        onChange(f);
      }}
      className="block w-full text-sm text-gray-200 file:mr-4 file:rounded-lg file:border-0 file:bg-blue-600 file:px-4 file:py-2 file:text-white hover:file:bg-blue-500"
    />
    {hint && !file && <p className="field-hint">{hint}</p>}
    {file && (
      <div className="mt-2 flex items-center gap-3 text-sm text-gray-200">
        {file.type.startsWith("image/") ? <img src={URL.createObjectURL(file)} alt="" className="h-14 w-14 rounded object-cover" /> : <span className="flex h-14 w-14 items-center justify-center rounded bg-slate-700 text-xs">PDF</span>}
        <span className="truncate">{file.name}</span>
      </div>
    )}
  </div>
);
FilePick.propTypes = { id: PropTypes.string, label: PropTypes.string, hint: PropTypes.string, required: PropTypes.bool, file: PropTypes.object, onChange: PropTypes.func };

const OwnerVerification = ({ state, onChanged }) => {
  const { ownerStatus, verification: v } = state;
  const [f, setF] = useState({ legalName: "", businessName: "", idType: "citizenship", idNumber: "", proofType: "pan_vat" });
  const [files, setFiles] = useState({ idFront: null, idBack: null, proofFile: null, selfie: null });
  const [agree, setAgree] = useState(false);
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));
  const needBack = f.idType !== "passport";

  const submit = async (e) => {
    e.preventDefault();
    if (!files.idFront || (needBack && !files.idBack) || !files.proofFile) return toast.error("Please add all required documents.");
    if (!agree) return toast.error("Please tick the confirmation box.");
    const form = new FormData();
    Object.entries(f).forEach(([k, val]) => form.append(k, val));
    Object.entries(files).forEach(([k, val]) => val && form.append(k, val));
    setSaving(true);
    try {
      await axios.post(`${API_BASE_URL}/api/owner/verification`, form, { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } });
      toast.success("Documents sent. We will review them soon.");
      onChanged();
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not upload your documents. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl p-6 text-white">
      <ToastContainer position="top-right" theme="dark" />
      <h1 className="text-3xl font-bold">Verify your identity</h1>
      <p className="mt-2 text-gray-300">Players trust arenas that are run by real, verified owners. We check your ID and proof that you run the arena before it appears to players.</p>

      {ownerStatus === "approved" && (
        <div className="surface-pad mt-6 border-emerald-500/40">
          <p className="text-xl font-semibold text-emerald-300">✓ You are verified</p>
          <p className="mt-1 text-gray-200">Your arenas can now be listed and booked by players.</p>
          <Link to="/owner/arena" className="btn btn--primary mt-4">Add or manage arenas</Link>
        </div>
      )}

      {ownerStatus === "pending" && v && (
        <div className="surface-pad mt-6 border-amber-500/40">
          <p className="text-xl font-semibold text-amber-300">⏳ Your documents are being reviewed</p>
          <p className="mt-1 text-gray-200">You do not need to do anything. When we have decided, this page and your menu will update.</p>
          <dl className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
            <div><dt className="text-gray-400">Name on ID</dt><dd>{v.legalName}</dd></div>
            <div><dt className="text-gray-400">ID</dt><dd>{labelOf(ID_TYPES, v.idType)} · {v.idMasked}</dd></div>
            <div><dt className="text-gray-400">Ownership proof</dt><dd>{labelOf(PROOF_TYPES, v.proofType)}</dd></div>
            <div><dt className="text-gray-400">Sent</dt><dd>{format(new Date(v.submittedAt), "d MMM yyyy, h:mm a")}</dd></div>
          </dl>
        </div>
      )}

      {ownerStatus === "rejected" && v && (
        <div className="surface-pad mt-6 border-red-500/40">
          <p className="text-xl font-semibold text-red-300">We could not approve your documents</p>
          <p className="mt-2 rounded-lg bg-red-900/20 p-3 text-gray-100"><b>Reason:</b> {v.rejectionReason}</p>
          <p className="mt-2 text-gray-300">Please fix this and send your documents again below.</p>
        </div>
      )}

      {(ownerStatus === "unverified" || ownerStatus === "rejected" || !ownerStatus) && (
        <form onSubmit={submit} className="surface-pad mt-6 space-y-5" data-testid="verify-form">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="legalName" className="field-label">Full name exactly as on your ID *</label>
              <input id="legalName" className="field" value={f.legalName} onChange={set("legalName")} maxLength={80} />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="businessName" className="field-label">Business or arena name (optional)</label>
              <input id="businessName" className="field" value={f.businessName} onChange={set("businessName")} maxLength={80} />
            </div>
            <div>
              <label htmlFor="idType" className="field-label">ID document *</label>
              <select id="idType" className="field" value={f.idType} onChange={set("idType")}>{ID_TYPES.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}</select>
            </div>
            <div>
              <label htmlFor="idNumber" className="field-label">ID number *</label>
              <input id="idNumber" className="field" value={f.idNumber} onChange={set("idNumber")} maxLength={30} autoComplete="off" />
            </div>
            <FilePick id="idFront" label="ID photo – front" required file={files.idFront} onChange={(x) => setFiles((p) => ({ ...p, idFront: x }))} hint="A clear photo or scan. All four corners visible." />
            {needBack && <FilePick id="idBack" label="ID photo – back" required file={files.idBack} onChange={(x) => setFiles((p) => ({ ...p, idBack: x }))} />}
          </div>

          <div className="grid gap-4 sm:grid-cols-2 border-t border-slate-700/60 pt-5">
            <div className="sm:col-span-2">
              <label htmlFor="proofType" className="field-label">Proof that you run this arena *</label>
              <select id="proofType" className="field" value={f.proofType} onChange={set("proofType")}>{PROOF_TYPES.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}</select>
            </div>
            <FilePick id="proofFile" label="Upload the document" required file={files.proofFile} onChange={(x) => setFiles((p) => ({ ...p, proofFile: x }))} hint="JPG, PNG, WEBP or PDF, up to 5 MB." />
            <FilePick id="selfie" label="Selfie holding your ID (optional)" file={files.selfie} onChange={(x) => setFiles((p) => ({ ...p, selfie: x }))} hint="Helps us approve you faster." />
          </div>

          <label className="flex items-start gap-3 text-sm text-gray-200">
            <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-1 h-4 w-4" />
            <span>I confirm these documents are mine and are genuine. I understand they are stored privately, seen only by the {`Sports Arena`} review team, and used only to verify me (see the <Link to="/privacy" target="_blank" className="underline text-blue-300">Privacy Policy</Link>).</span>
          </label>

          <button type="submit" disabled={saving} className="btn btn--primary btn--lg">{saving ? "Uploading…" : ownerStatus === "rejected" ? "Send documents again" : "Submit for verification"}</button>
        </form>
      )}
    </div>
  );
};

OwnerVerification.propTypes = { state: PropTypes.object.isRequired, onChanged: PropTypes.func.isRequired };
export default OwnerVerification;
