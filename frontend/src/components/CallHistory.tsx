import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { callsApi } from "../services/api";
import { useToast } from "../hooks/useToast";
import type { Call } from "../types";
import { getErrorMessage } from "../utils/errors";
import { formatDate, formatTime } from "../utils/format";
import AddCallModal from "./AddCallModal";
import Modal from "./Modal";
import VerdictBadge from "./VerdictBadge";

interface CallHistoryProps {
  customerId: number;
  calls: Call[];
  maxCalls: number;
  isAdmin: boolean;
  onAddClick: () => void;
  onChanged: () => void | Promise<void>;
}

/** Call table + counter. Editing/deleting calls is shown to ADMIN only (and enforced by the API). */
export default function CallHistory({ customerId, calls, maxCalls, isAdmin, onAddClick, onChanged }: CallHistoryProps) {
  const { notify } = useToast();
  const [editing, setEditing] = useState<Call | null>(null);
  const [deleting, setDeleting] = useState<Call | null>(null);
  const [busy, setBusy] = useState(false);
  const atLimit = calls.length >= maxCalls;

  const confirmDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await callsApi.remove(deleting.id);
      notify("success", "Call deleted.");
      setDeleting(null);
      await onChanged();
    } catch (err) {
      notify("error", getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-label="Call history">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <p className="font-mono text-sm">
          {calls.length} {calls.length === 1 ? "call" : "calls"}
        </p>
        <button
          type="button"
          className="btn-primary"
          onClick={onAddClick}
          disabled={atLimit}
          title={atLimit ? `Maximum of ${maxCalls} calls reached` : "Record a new call"}
        >
          <Plus className="h-4 w-4" /> Add Call
        </button>
      </div>
      {atLimit && <p className="mb-3 text-xs text-navy-500">Maximum of {maxCalls} calls reached.</p>}

      {calls.length === 0 ? (
        <p className="rounded-lg border border-dashed border-line p-6 text-center text-sm text-navy-500">
          No calls recorded yet.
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
              {calls.map((c) => (
                <tr key={c.id} className="align-top">
                  <td className="px-3 py-2 font-mono">{c.call_number}</td>
                  <td className="whitespace-nowrap px-3 py-2">{formatDate(c.call_date)}</td>
                  <td className="whitespace-nowrap px-3 py-2">{formatTime(c.call_time)}</td>
                  <td className="px-3 py-2"><VerdictBadge verdict={c.verdict} /></td>
                  <td className="px-3 py-2 whitespace-pre-wrap break-words">{c.remark || "—"}</td>
                  <td className="px-3 py-2">{c.created_by_name || "—"}</td>
                  {isAdmin && (
                    <td className="whitespace-nowrap px-3 py-2 text-right">
                      <button className="rounded p-1.5 text-navy-500 hover:bg-surface" aria-label={`Edit call ${c.call_number}`} onClick={() => setEditing(c)}>
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button className="rounded p-1.5 text-red-600 hover:bg-red-50" aria-label={`Delete call ${c.call_number}`} onClick={() => setDeleting(c)}>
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

      <AddCallModal
        open={editing !== null}
        customerId={customerId}
        call={editing}
        onClose={() => setEditing(null)}
        onSaved={onChanged}
      />

      <Modal open={deleting !== null} onClose={() => setDeleting(null)} title="Delete call?">
        <p className="text-sm text-navy-700">
          Call #{deleting?.call_number} will be permanently deleted and later calls renumbered. This cannot be undone.
        </p>
        <div className="mt-5 flex justify-end gap-3">
          <button className="btn-secondary" onClick={() => setDeleting(null)} disabled={busy}>Cancel</button>
          <button className="btn-danger" onClick={confirmDelete} disabled={busy}>Delete call</button>
        </div>
      </Modal>
    </section>
  );
}
