import { Loader2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { customersApi, visitsApi } from "../services/api";
import { useToast } from "../hooks/useToast";
import type { Visit, VisitInput } from "../types";
import { VERDICT_LABELS } from "../utils/constants";
import { getErrorMessage, getFieldErrors } from "../utils/errors";
import { nowHHMM, todayISO } from "../utils/format";
import Modal from "./Modal";

interface AddVisitModalProps {
  open: boolean;
  customerId: number;
  /** When provided the modal edits this visit (ADMIN only on the server). */
  visit?: Visit | null;
  onClose: () => void;
  onSaved: () => void | Promise<void>;
}

export default function AddVisitModal({ open, customerId, visit = null, onClose, onSaved }: AddVisitModalProps) {
  const { notify } = useToast();
  const [form, setForm] = useState<VisitInput>({ visit_date: "", visit_time: "", verdict: "", remark: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Defaults: today's date and the current time for new visits.
  useEffect(() => {
    if (!open) return;
    setErrors({});
    setFormError(null);
    setSaving(false);
    setForm(
      visit
        ? {
            visit_date: visit.visit_date,
            visit_time: visit.visit_time.slice(0, 5),
            verdict: visit.verdict,
            remark: visit.remark,
          }
        : { visit_date: todayISO(), visit_time: nowHHMM(), verdict: "", remark: "" },
    );
  }, [open, visit]);

  const set = <K extends keyof VisitInput>(key: K, value: VisitInput[K]) => setForm((f) => ({ ...f, [key]: value }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (saving) return; // guards against double submits
    const local: Record<string, string> = {};
    if (!form.visit_date) local.visit_date = "Visit date is required.";
    if (!form.visit_time) local.visit_time = "Visit time is required.";
    if (!form.verdict) local.verdict = "Please choose a verdict.";
    setErrors(local);
    setFormError(null);
    if (Object.keys(local).length) return;

    setSaving(true);
    try {
      if (visit) {
        await visitsApi.update(visit.id, form);
        notify("success", `Visit #${visit.visit_number} updated.`);
      } else {
        const created = await customersApi.addVisit(customerId, form);
        notify("success", `Visit #${created.visit_number} recorded.`);
      }
      await onSaved();
      onClose();
    } catch (err) {
      setErrors(getFieldErrors(err));
      setFormError(getErrorMessage(err));
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={visit ? `Edit visit #${visit.visit_number}` : "Add visit"}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        {formError && (
          <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {formError}
          </p>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="visit_date" className="label">Visit date *</label>
            <input
              id="visit_date"
              type="date"
              className={`input ${errors.visit_date ? "input-error" : ""}`}
              value={form.visit_date}
              onChange={(e) => set("visit_date", e.target.value)}
            />
            {errors.visit_date && <p className="mt-1 text-xs text-red-600">{errors.visit_date}</p>}
          </div>
          <div>
            <label htmlFor="visit_time" className="label">Visit time *</label>
            <input
              id="visit_time"
              type="time"
              className={`input ${errors.visit_time ? "input-error" : ""}`}
              value={form.visit_time}
              onChange={(e) => set("visit_time", e.target.value)}
            />
            {errors.visit_time && <p className="mt-1 text-xs text-red-600">{errors.visit_time}</p>}
          </div>
        </div>
        <div>
          <label htmlFor="verdict" className="label">Verdict *</label>
          <select
            id="verdict"
            className={`input ${errors.verdict ? "input-error" : ""}`}
            value={form.verdict}
            onChange={(e) => set("verdict", e.target.value as VisitInput["verdict"])}
          >
            <option value="">Select verdict…</option>
            {Object.entries(VERDICT_LABELS).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
          {errors.verdict && <p className="mt-1 text-xs text-red-600">{errors.verdict}</p>}
        </div>
        <div>
          <label htmlFor="visit_remark" className="label">Visit remark</label>
          <textarea
            id="visit_remark"
            rows={4}
            className="input"
            value={form.remark}
            onChange={(e) => set("remark", e.target.value)}
            placeholder="What was discussed?"
          />
          {errors.remark && <p className="mt-1 text-xs text-red-600">{errors.remark}</p>}
        </div>
        <div className="flex justify-end gap-3 pt-2">
          <button type="button" className="btn-secondary" onClick={onClose} disabled={saving}>Cancel</button>
          <button type="submit" className="btn-primary" disabled={saving}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {visit ? "Save changes" : "Save visit"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
