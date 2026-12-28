import { Loader2 } from "lucide-react";
import { useState, type FormEvent, type ReactNode } from "react";
import type { Customer, CustomerInput } from "../types";
import { COUNTRY_CODES, INDIAN_STATES } from "../utils/constants";
import { getErrorMessage, getFieldErrors } from "../utils/errors";

interface CustomerFormProps {
  /** Existing customer when editing; omit when creating. */
  initial?: Customer;
  submitLabel: string;
  onSubmit: (data: CustomerInput) => Promise<void>;
  onCancel: () => void;
}

type Errors = Partial<Record<keyof CustomerInput, string>>;

function validate(values: CustomerInput): Errors {
  const e: Errors = {};
  if (!values.business_name.trim()) e.business_name = "Business name is required.";
  if (values.business_name.length > 200) e.business_name = "Maximum 200 characters.";
  if (values.gst_number.length > 20) e.gst_number = "Maximum 20 characters.";
  if (!values.city.trim()) e.city = "City is required.";
  if (values.city.length > 100) e.city = "Maximum 100 characters.";
  if (!values.state) e.state = "Please select a state.";
  if (!values.contact_person.trim()) e.contact_person = "Customer name is required.";
  if (values.contact_person.length > 200) e.contact_person = "Maximum 200 characters.";
  if (values.salesperson.length > 200) e.salesperson = "Maximum 200 characters.";
  if (!/^\+\d{1,4}$/.test(values.country_code)) e.country_code = "Use a format like +91.";
  if (!/^\d+$/.test(values.phone_number)) e.phone_number = "Phone number is required (digits only).";
  else if (values.country_code === "+91" && values.phone_number.length !== 10)
    e.phone_number = "Enter exactly 10 digits for an Indian (+91) number.";
  else if (values.phone_number.length < 4) e.phone_number = "Phone number is too short.";
  return e;
}

function Field({ id, label, required, error, children }: { id: string; label: string; required?: boolean; error?: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="label">
        {label} {required && <span className="text-red-600" aria-hidden>*</span>}
      </label>
      {children}
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}

/** One form for both create and edit. */
export default function CustomerForm({ initial, submitLabel, onSubmit, onCancel }: CustomerFormProps) {
  const [values, setValues] = useState<CustomerInput>({
    business_name: initial?.business_name ?? "",
    gst_number: initial?.gst_number ?? "",
    city: initial?.city ?? "",
    state: initial?.state ?? "",
    contact_person: initial?.contact_person ?? "",
    salesperson: initial?.salesperson ?? "",
    country_code: initial?.country_code ?? "+91",
    phone_number: initial?.phone_number ?? "",
    remark: initial?.remark ?? "",
    customer_status: initial?.customer_status ?? "none",
  });
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const set = <K extends keyof CustomerInput>(key: K, value: CustomerInput[K]) =>
    setValues((v) => ({ ...v, [key]: value }));
  const cls = (key: keyof CustomerInput) => `input ${errors[key] ? "input-error" : ""}`;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (saving) return;
    const local = validate(values);
    setErrors(local);
    setFormError(null);
    if (Object.keys(local).length) return;

    setSaving(true);
    try {
      await onSubmit({
        ...values,
        business_name: values.business_name.trim(),
        city: values.city.trim(),
        contact_person: values.contact_person.trim(),
        salesperson: values.salesperson.trim(),
        gst_number: values.gst_number.trim(),
      });
    } catch (err) {
      setErrors(getFieldErrors(err) as Errors);
      setFormError(getErrorMessage(err));
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="card space-y-5 p-5 sm:p-6">
      {formError && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {formError}
        </p>
      )}
      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="business_name" label="Business name" required error={errors.business_name}>
          <input id="business_name" className={cls("business_name")} maxLength={200} value={values.business_name} onChange={(e) => set("business_name", e.target.value)} />
        </Field>
        <Field id="gst_number" label="Registration / GST number" error={errors.gst_number}>
          <input id="gst_number" className={`${cls("gst_number")} font-mono`} maxLength={20} value={values.gst_number} onChange={(e) => set("gst_number", e.target.value)} />
        </Field>
        <Field id="contact_person" label="Customer name" required error={errors.contact_person}>
          <input id="contact_person" className={cls("contact_person")} maxLength={200} value={values.contact_person} onChange={(e) => set("contact_person", e.target.value)} />
        </Field>
        <Field id="salesperson" label="Salesperson" error={errors.salesperson}>
          <input id="salesperson" className={cls("salesperson")} maxLength={200} value={values.salesperson} onChange={(e) => set("salesperson", e.target.value)} />
        </Field>
        <Field id="phone_number" label="Phone number" required error={errors.phone_number ?? errors.country_code}>
          <div className="flex gap-2">
            <input
              id="country_code"
              aria-label="Country code"
              list="country-codes"
              className={`${cls("country_code")} w-24 font-mono`}
              maxLength={5}
              value={values.country_code}
              onChange={(e) => set("country_code", e.target.value)}
            />
            <datalist id="country-codes">
              {COUNTRY_CODES.map((code) => <option key={code} value={code} />)}
            </datalist>
            <input
              id="phone_number"
              inputMode="numeric"
              autoComplete="tel-national"
              className={`${cls("phone_number")} font-mono`}
              maxLength={10}
              value={values.phone_number}
              onChange={(e) => set("phone_number", e.target.value.replace(/\D/g, "").slice(0, 10))}
            />
          </div>
        </Field>
        <Field id="city" label="City" required error={errors.city}>
          <input id="city" className={cls("city")} maxLength={100} value={values.city} onChange={(e) => set("city", e.target.value)} />
        </Field>
        <Field id="state" label="State" required error={errors.state}>
          <select id="state" className={cls("state")} value={values.state} onChange={(e) => set("state", e.target.value)}>
            <option value="">Select state…</option>
            {INDIAN_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </Field>
      </div>
      <Field id="customer_status" label="Customer Status">
        <select
          id="customer_status"
          className={cls("customer_status")}
          value={values.customer_status}
          onChange={(e) => set("customer_status", e.target.value)}
        >
          <option value="none">Not a Customer</option>
          <option value="active">Active Customer</option>
          <option value="former">Former Customer</option>
        </select>
      </Field>
      <Field id="remark" label="Remark" error={errors.remark}>
        <textarea id="remark" rows={4} className="input" value={values.remark} onChange={(e) => set("remark", e.target.value)} />
      </Field>
      <div className="flex justify-end gap-3 border-t border-line pt-4">
        <button type="button" className="btn-secondary" onClick={onCancel} disabled={saving}>Cancel</button>
        <button type="submit" className="btn-primary" disabled={saving}>
          {saving && <Loader2 className="h-4 w-4 animate-spin" />}
          {submitLabel}
        </button>
      </div>
    </form>
  );
}
