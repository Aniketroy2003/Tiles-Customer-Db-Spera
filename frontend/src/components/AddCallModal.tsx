import { Loader2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { callsApi, customersApi } from "../services/api";
import { useToast } from "../hooks/useToast";
import type { Call, CallInput } from "../types";
import { VERDICT_LABELS } from "../utils/constants";
import { getErrorMessage, getFieldErrors } from "../utils/errors";
import { nowHHMM, todayISO } from "../utils/format";
import Modal from "./Modal";

interface AddCallModalProps {
  open: boolean;
  customerId: number;
  /** When provided the modal edits this call (ADMIN only on the server). */
  call?: Call | null;
  onClose: () => void;
  onSaved: () => void | Promise<void>;
}

export default function AddCallModal({ open, customerId, call = null, onClose, onSaved }: AddCallModalProps) {
  const { notify } = useToast();
  const [form, setForm] = useState<CallInput>({ call_date: "", call_time: "", verdict: "", remark: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Defaults: today's date and the current time for new calls.
  useEffect(() => {
    if (!open) return;
    setErrors({});
    setFormError(null);
    setSaving(false);
    setForm(
      call
        ? {
            call_date: call.call_date,
            call_time: call.call_time.slice(0, 5),
            verdict: call.verdict,
            remark: call.remark,
          }
        : { call_date: todayISO(), call_time: nowHHMM(), verdict: "", remark: "" },
    );
  }, [open, call]);

  const set = <K extends keyof CallInput>(key: K, value: CallInput[K]) => setForm((f) => ({ ...f, [key]: value }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (saving) return; // guards against double submits
    const local: Record<string, string> = {};
    if (!form.call_date) local.call_date = "Call date is required.";
    if (!form.call_time) local.call_time = "Call time is required.";
    if (!form.verdict) local.verdict = "Please choose a verdict.";
    setErrors(local);
    setFormError(null);
    if (Object.keys(local).length) return;

    setSaving(true);
    try {
      if (call) {
        await callsApi.update(call.id, form);
        notify("success", `Call #${call.call_number} updated.`);
      } else {
        const created = await customersApi.addCall(customerId, form);
        notify("success", `Call #${created.call_number} recorded.`);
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
    <Modal open={open} onClose={onClose} title={call ? `Edit call #${call.call_number}` : "Add call"}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        {formError && (
          <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {formError}
          </p>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="call_date" className="label">Call date *</label>
            <input
              id="call_date"
              type="date"
              className={`input ${errors.call_date ? "input-error" : ""}`}
              value={form.call_date}
              onChange={(e) => set("call_date", e.target.value)}
            />
            {errors.call_date && <p className="mt-1 text-xs text-red-600">{errors.call_date}</p>}
          </div>
          <div>
            <label htmlFor="call_time" className="label">Call time *</label>
            <input
              id="call_time"
              type="time"
              className={`input ${errors.call_time ? "input-error" : ""}`}
              value={form.call_time}
              onChange={(e) => set("call_time", e.target.value)}
            />
            {errors.call_time && <p className="mt-1 text-xs text-red-600">{errors.call_time}</p>}
          </div>
        </div>
        <div>
          <label htmlFor="call_verdict" className="label">Verdict *</label>
          <select
            id="call_verdict"
            className={`input ${errors.verdict ? "input-error" : ""}`}
            value={form.verdict}
            onChange={(e) => set("verdict", e.target.value as CallInput["verdict"])}
          >
            <option value="">Select verdict…</option>
            {Object.entries(VERDICT_LABELS).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
          {errors.verdict && <p className="mt-1 text-xs text-red-600">{errors.verdict}</p>}
        </div>
        <div>
          <label htmlFor="call_remark" className="label">Call remark</label>
          <textarea
            id="call_remark"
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
            {call ? "Save changes" : "Save call"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
