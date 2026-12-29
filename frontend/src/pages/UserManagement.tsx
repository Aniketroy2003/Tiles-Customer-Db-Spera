import { ArrowDown, ArrowUp, KeyRound, Pencil, Plus, Power } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import ErrorMessage from "../components/ErrorMessage";
import Modal from "../components/Modal";
import Spinner from "../components/Spinner";
import UserForm from "../components/UserForm";
import { useAuth } from "../hooks/useAuth";
import { useToast } from "../hooks/useToast";
import { usersApi } from "../services/api";
import type { User, UserInput } from "../types";
import { getErrorMessage } from "../utils/errors";

export default function UserManagement() {
  const { user: me } = useAuth();
  const { notify } = useToast();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [formFor, setFormFor] = useState<User | "new" | null>(null);
  const [resetFor, setResetFor] = useState<User | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [resetError, setResetError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setUsers(await usersApi.list());
      setError(null);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const save = async (data: UserInput) => {
    if (formFor === "new") {
      await usersApi.create(data);
      notify("success", "User created.");
    } else if (formFor) {
      await usersApi.update(formFor.id, data);
      notify("success", "User updated.");
    }
    setFormFor(null);
    await load();
  };

  const toggleActive = async (u: User) => {
    try {
      await usersApi.update(u.id, { is_active: !u.is_active });
      notify("success", `${u.username} ${u.is_active ? "deactivated" : "activated"}.`);
      await load();
    } catch (err) {
      notify("error", getErrorMessage(err));
    }
  };

  const move = async (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= users.length) return;
    const reordered = [...users];
    [reordered[index], reordered[target]] = [reordered[target], reordered[index]];
    setUsers(reordered); // optimistic
    try {
      setUsers(await usersApi.reorder(reordered.map((u) => u.id)));
    } catch (err) {
      notify("error", getErrorMessage(err));
      await load();
    }
  };

  const submitReset = async (e: FormEvent) => {
    e.preventDefault();
    if (!resetFor || busy) return;
    if (!newPassword) {
      setResetError("Enter a new password.");
      return;
    }
    setBusy(true);
    setResetError(null);
    try {
      await usersApi.resetPassword(resetFor.id, newPassword);
      notify("success", `Password reset for ${resetFor.username}.`);
      setResetFor(null);
      setNewPassword("");
    } catch (err) {
      setResetError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <div className="mb-6 flex flex-col items-start justify-between gap-4 sm:flex-row sm:flex-wrap sm:items-end">
        <div>
          <p className="eyebrow">Administration</p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-4xl">Users</h1>
          <p className="mt-2 text-sm text-navy-700 sm:text-base">{users.length} user{users.length === 1 ? "" : "s"}. Use the arrows to change display order.</p>
        </div>
        <button className="btn-primary w-full justify-center sm:w-auto" onClick={() => setFormFor("new")}>
          <Plus className="h-4 w-4" /> New User
        </button>
      </div>

      {loading && <Spinner />}
      {error && <ErrorMessage message={error} onRetry={load} />}

      {!loading && !error && (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-surface font-mono text-xs uppercase tracking-wider text-navy-500">
              <tr>
                <th className="px-4 py-3">Order</th>
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Position</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {users.map((u, index) => (
                <tr key={u.id} className={u.is_active ? "" : "bg-surface text-navy-500"}>
                  <td className="whitespace-nowrap px-4 py-3">
                    <button className="rounded p-1 hover:bg-surface disabled:opacity-30" aria-label={`Move ${u.username} up`} disabled={index === 0} onClick={() => move(index, -1)}>
                      <ArrowUp className="h-4 w-4" />
                    </button>
                    <button className="rounded p-1 hover:bg-surface disabled:opacity-30" aria-label={`Move ${u.username} down`} disabled={index === users.length - 1} onClick={() => move(index, 1)}>
                      <ArrowDown className="h-4 w-4" />
                    </button>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-semibold">{u.full_name}</p>
                    <p className="font-mono text-xs text-navy-500">{u.username}{u.email ? ` · ${u.email}` : ""}</p>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full border px-2 py-0.5 text-xs font-medium ${u.role === "ADMIN" ? "border-accent/30 bg-accent-light text-accent" : "border-line bg-white"}`}>
                      {u.role === "ADMIN" ? "Administrator" : "Marketer"}
                    </span>
                  </td>
                  <td className="px-4 py-3">{u.position || "—"}</td>
                  <td className="px-4 py-3">{u.is_active ? "Active" : "Inactive"}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-right">
                    <button className="rounded p-1.5 hover:bg-surface" aria-label={`Edit ${u.username}`} title="Edit" onClick={() => setFormFor(u)}>
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button className="rounded p-1.5 hover:bg-surface" aria-label={`Reset password for ${u.username}`} title="Reset password" onClick={() => { setResetFor(u); setNewPassword(""); setResetError(null); }}>
                      <KeyRound className="h-4 w-4" />
                    </button>
                    <button
                      className="rounded p-1.5 hover:bg-surface disabled:opacity-30"
                      aria-label={u.is_active ? `Deactivate ${u.username}` : `Activate ${u.username}`}
                      title={u.is_active ? "Deactivate" : "Activate"}
                      disabled={u.id === me?.id}
                      onClick={() => toggleActive(u)}
                    >
                      <Power className={`h-4 w-4 ${u.is_active ? "text-emerald-600" : "text-red-600"}`} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={formFor !== null} onClose={() => setFormFor(null)} title={formFor === "new" ? "New user" : "Edit user"}>
        {formFor !== null && (
          <UserForm key={formFor === "new" ? "new" : formFor.id} initial={formFor === "new" ? undefined : formFor} onSubmit={save} onCancel={() => setFormFor(null)} />
        )}
      </Modal>

      <Modal open={resetFor !== null} onClose={() => setResetFor(null)} title={`Reset password — ${resetFor?.username ?? ""}`}>
        <form onSubmit={submitReset} className="space-y-4" noValidate>
          {resetError && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{resetError}</p>}
          <div>
            <label htmlFor="new_password" className="label">New password</label>
            <input id="new_password" type="password" autoComplete="new-password" className="input" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
          </div>
          <div className="flex justify-end gap-3">
            <button type="button" className="btn-secondary" onClick={() => setResetFor(null)} disabled={busy}>Cancel</button>
            <button type="submit" className="btn-primary" disabled={busy}>Reset password</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
