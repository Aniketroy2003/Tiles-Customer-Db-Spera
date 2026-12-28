import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { visitsApi } from "../services/api";
import { useToast } from "../hooks/useToast";
import type { Visit } from "../types";
import { getErrorMessage } from "../utils/errors";
import { formatDate, formatTime } from "../utils/format";
import AddVisitModal from "./AddVisitModal";
import Modal from "./Modal";
import VerdictBadge from "./VerdictBadge";

interface VisitHistoryProps {
  customerId: number;
  visits: Visit[];
  maxVisits: number;
  isAdmin: boolean;
  onAddClick: () => void;
  onChanged: () => void | Promise<void>;
}

/** Visit table + counter. Editing/deleting visits is shown to ADMIN only (and enforced by the API). */
export default function VisitHistory({ customerId, visits, maxVisits, isAdmin, onAddClick, onChanged }: VisitHistoryProps) {
  const { notify } = useToast();
  const [editing, setEditing] = useState<Visit | null>(null);
  const [deleting, setDeleting] = useState<Visit | null>(null);
  const [busy, setBusy] = useState(false);
  const atLimit = visits.length >= maxVisits;

  const confirmDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await visitsApi.remove(deleting.id);
      notify("success", "Visit deleted.");
      setDeleting(null);
      await onChanged();
    } catch (err) {
      notify("error", getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-label="Visit history">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <p className="font-mono text-sm">
          {visits.length} {visits.length === 1 ? "visit" : "visits"}
        </p>
        <button
          type="button"
          className="btn-primary"
          onClick={onAddClick}
          disabled={atLimit}
          title={atLimit ? `Maximum of ${maxVisits} visits reached` : "Record a new visit"}
        >
          <Plus className="h-4 w-4" /> Add Visit
        </button>
      </div>
      {atLimit && <p className="mb-3 text-xs text-navy-500">Maximum of {maxVisits} visits reached.</p>}

      {visits.length === 0 ? (
        <p className="rounded-lg border border-dashed border-line p-6 text-center text-sm text-navy-500">
          No visits recorded yet.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-line">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="bg-surface font-mono text-xs uppercase tracking-wider text-navy-500">
              <tr>
                <th className="px-3 py-2">#</th>
                <th className="px-3 py-2">Date</th>
                <th className="px-3 py-2">Time</th>
                <th className="px-3 py-2">Verdict</th>
                <th className="px-3 py-2">Remark</th>
                <th className="px-3 py-2">Recorded by</th>
                {isAdmin && <th className="px-3 py-2 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {visits.map((v) => (
                <tr key={v.id} className="align-top">
                  <td className="px-3 py-2 font-mono">{v.visit_number}</td>
                  <td className="whitespace-nowrap px-3 py-2">{formatDate(v.visit_date)}</td>
                  <td className="whitespace-nowrap px-3 py-2">{formatTime(v.visit_time)}</td>
                  <td className="px-3 py-2"><VerdictBadge verdict={v.verdict} /></td>
                  <td className="px-3 py-2 whitespace-pre-wrap break-words">{v.remark || "—"}</td>
                  <td className="px-3 py-2">{v.created_by_name || "—"}</td>
                  {isAdmin && (
                    <td className="whitespace-nowrap px-3 py-2 text-right">
                      <button className="rounded p-1.5 text-navy-500 hover:bg-surface" aria-label={`Edit visit ${v.visit_number}`} onClick={() => setEditing(v)}>
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button className="rounded p-1.5 text-red-600 hover:bg-red-50" aria-label={`Delete visit ${v.visit_number}`} onClick={() => setDeleting(v)}>
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <AddVisitModal
        open={editing !== null}
        customerId={customerId}
        visit={editing}
        onClose={() => setEditing(null)}
        onSaved={onChanged}
      />

      <Modal open={deleting !== null} onClose={() => setDeleting(null)} title="Delete visit?">
        <p className="text-sm text-navy-700">
          Visit #{deleting?.visit_number} will be permanently deleted and later visits renumbered. This cannot be undone.
        </p>
        <div className="mt-5 flex justify-end gap-3">
          <button className="btn-secondary" onClick={() => setDeleting(null)} disabled={busy}>Cancel</button>
          <button className="btn-danger" onClick={confirmDelete} disabled={busy}>Delete visit</button>
        </div>
      </Modal>
    </section>
  );
}
