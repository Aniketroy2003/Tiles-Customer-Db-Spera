import { Loader2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import type { Role, User, UserInput } from "../types";
import { getErrorMessage, getFieldErrors } from "../utils/errors";

interface UserFormProps {
  initial?: User;
  onSubmit: (data: UserInput) => Promise<void>;
  onCancel: () => void;
}

export default function UserForm({ initial, onSubmit, onCancel }: UserFormProps) {
  const editing = Boolean(initial);
  const [values, setValues] = useState<UserInput>({
    username: initial?.username ?? "",
    first_name: initial?.first_name ?? "",
    last_name: initial?.last_name ?? "",
    email: initial?.email ?? "",
    role: initial?.role ?? "MARKETER",
    position: initial?.position ?? "",
    is_active: initial?.is_active ?? true,
    password: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const set = <K extends keyof UserInput>(key: K, value: UserInput[K]) => setValues((v) => ({ ...v, [key]: value }));
  const cls = (key: string) => `input ${errors[key] ? "input-error" : ""}`;
  const err = (key: string) => errors[key] && <p className="mt-1 text-xs text-red-600">{errors[key]}</p>;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (saving) return;
    const local: Record<string, string> = {};
    if (!values.username.trim()) local.username = "Username is required.";
    if (!editing && !values.password) local.password = "Password is required for a new user.";
    setErrors(local);
    setFormError(null);
    if (Object.keys(local).length) return;

    const payload: UserInput = { ...values, username: values.username.trim() };
    if (editing) delete payload.password; // passwords are changed via "Reset password"
    setSaving(true);
    try {
      await onSubmit(payload);
    } catch (e2) {
      setErrors(getFieldErrors(e2));
      setFormError(getErrorMessage(e2));
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {formError && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{formError}</p>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="u_username" className="label">Username *</label>
          <input id="u_username" className={cls("username")} value={values.username} onChange={(e) => set("username", e.target.value)} autoComplete="off" />
          {err("username")}
        </div>
        <div>
          <label htmlFor="u_email" className="label">Email</label>
          <input id="u_email" type="email" className={cls("email")} value={values.email} onChange={(e) => set("email", e.target.value)} />
          {err("email")}
        </div>
        <div>
          <label htmlFor="u_first" className="label">First name</label>
          <input id="u_first" className="input" value={values.first_name} onChange={(e) => set("first_name", e.target.value)} />
        </div>
        <div>
          <label htmlFor="u_last" className="label">Last name</label>
          <input id="u_last" className="input" value={values.last_name} onChange={(e) => set("last_name", e.target.value)} />
        </div>
        <div>
          <label htmlFor="u_role" className="label">Role *</label>
          <select id="u_role" className="input" value={values.role} onChange={(e) => set("role", e.target.value as Role)}>
            <option value="MARKETER">Marketer</option>
            <option value="ADMIN">Administrator</option>
          </select>
          {err("role")}
        </div>
        <div>
          <label htmlFor="u_position" className="label">Position / title</label>
          <input id="u_position" className="input" value={values.position} onChange={(e) => set("position", e.target.value)} />
        </div>
      </div>
      {!editing && (
        <div>
          <label htmlFor="u_password" className="label">Password *</label>
          <input id="u_password" type="password" autoComplete="new-password" className={cls("password")} value={values.password} onChange={(e) => set("password", e.target.value)} />
          {err("password")}
        </div>
      )}
      <label className="flex items-center gap-2 text-sm font-medium">
        <input type="checkbox" className="h-4 w-4 accent-navy" checked={values.is_active} onChange={(e) => set("is_active", e.target.checked)} />
        Active (can sign in)
      </label>
      <div className="flex justify-end gap-3 pt-2">
        <button type="button" className="btn-secondary" onClick={onCancel} disabled={saving}>Cancel</button>
        <button type="submit" className="btn-primary" disabled={saving}>
          {saving && <Loader2 className="h-4 w-4 animate-spin" />}
          {editing ? "Save changes" : "Create user"}
        </button>
      </div>
    </form>
  );
}
