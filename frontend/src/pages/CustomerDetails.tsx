import { ArrowLeft, Pencil, Plus, Printer, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import AddCallModal from "../components/AddCallModal";
import AddVisitModal from "../components/AddVisitModal";
import CallHistory from "../components/CallHistory";
import CustomerImagesSection from "../components/CustomerImagesSection";
import ErrorMessage from "../components/ErrorMessage";
import Modal from "../components/Modal";
import PrintCustomer from "../components/PrintCustomer";
import Spinner from "../components/Spinner";
import VerdictBadge from "../components/VerdictBadge";
import VisitHistory from "../components/VisitHistory";
import { useAuth } from "../hooks/useAuth";
import { useToast } from "../hooks/useToast";
import { customersApi } from "../services/api";
import type { Call, Customer, Visit } from "../types";
import { getErrorMessage } from "../utils/errors";
import { formatDate, formatPhone, formatTime } from "../utils/format";

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="eyebrow">{label}</dt>
      <dd className="mt-1 break-words text-navy">{children}</dd>
    </div>
  );
}

export default function CustomerDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isAdmin } = useAuth();
  const { notify } = useToast();

  const [customer, setCustomer] = useState<Customer | null>(null);
  const [visits, setVisits] = useState<Visit[]>([]);
  const [calls, setCalls] = useState<Call[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [addingCall, setAddingCall] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const [c, v, cl] = await Promise.all([customersApi.get(id), customersApi.visits(id), customersApi.calls(id)]);
      setCustomer(c);
      setVisits(v);
      setCalls(cl);
      setError(null);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    setLoading(true);
    void load();
  }, [load]);

  const remove = async () => {
    if (!customer) return;
    setDeleting(true);
    try {
      await customersApi.remove(customer.id);
      notify("success", "Customer deleted.");
      navigate("/", { replace: true });
    } catch (err) {
      notify("error", getErrorMessage(err));
      setDeleting(false);
      setConfirmDelete(false);
    }
  };

  if (loading) return <Spinner />;
  if (error || !customer) return <ErrorMessage message={error ?? "Customer not found."} onRetry={load} />;
  const c = customer;

  return (
    <>
      {/* Screen view. Everything here is hidden when printing. */}
      <div className="print:hidden">
        <Link to="/" className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-navy-500 hover:text-navy">
          <ArrowLeft className="h-4 w-4" /> All customers
        </Link>

        <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <p className="eyebrow">Customer</p>
            <h1 className="mt-2 break-words text-3xl font-bold tracking-tight">{c.business_name}</h1>
            <p className="mt-1 text-navy-500">{c.contact_person}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link to={`/customers/${c.id}/edit`} className="btn-secondary">
              <Pencil className="h-4 w-4" /> Edit Customer
            </Link>
            <button className="btn-secondary" onClick={() => setAdding(true)} disabled={visits.length >= c.max_visits}>
              <Plus className="h-4 w-4" /> Add Visit
            </button>
            <button className="btn-secondary" onClick={() => setAddingCall(true)} disabled={calls.length >= c.max_calls}>
              <Plus className="h-4 w-4" /> Add Call
            </button>
            <button className="btn-secondary" onClick={() => window.print()}>
              <Printer className="h-4 w-4" /> Print Customer
            </button>
            {isAdmin && (
              <button className="btn-danger" onClick={() => setConfirmDelete(true)}>
                <Trash2 className="h-4 w-4" /> Delete Customer
              </button>
            )}
          </div>
        </div>

        <section className="card mb-6 p-5 sm:p-6" aria-label="Customer information">
          <h2 className="mb-4 text-lg font-semibold">Customer information</h2>
          <dl className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            <Detail label="Business name">{c.business_name}</Detail>
            <Detail label="GST / Registration no.">
              {c.gst_number ? <span className="font-mono text-sm">{c.gst_number}</span> : "—"}
            </Detail>
            <Detail label="Customer name">{c.contact_person}</Detail>
            <Detail label="Salesperson">{c.salesperson || "—"}</Detail>
            <Detail label="Phone"><span className="font-mono text-sm">{formatPhone(c.country_code, c.phone_number)}</span></Detail>
            <Detail label="City">{c.city}</Detail>
            <Detail label="State">{c.state}</Detail>
            <Detail label="Latest visit">
              <span className="mr-2">{formatDate(c.latest_visit_date)}{c.latest_visit_time ? `, ${formatTime(c.latest_visit_time)}` : ""}</span>
              <VerdictBadge verdict={c.latest_visit_verdict} />
            </Detail>
            <Detail label="Latest call">
              <span className="mr-2">{formatDate(c.latest_call_date)}{c.latest_call_time ? `, ${formatTime(c.latest_call_time)}` : ""}</span>
              <VerdictBadge verdict={c.latest_call_verdict} />
            </Detail>
            <Detail label="Created by">{c.created_by_name || "—"}</Detail>
            <Detail label="Created">{formatDate(c.created_at.slice(0, 10))}</Detail>
            <Detail label="Customer Status">{c.customer_status_display || "—"}</Detail>
          </dl>
          <div className="mt-5 border-t border-line pt-4">
            <p className="eyebrow">Remark</p>
            <p className="mt-1 whitespace-pre-wrap">{c.remark || "Satisfied with the product"}</p>
          </div>
        </section>

        <CustomerImagesSection
          customerId={c.id}
          images={c.images}
          maxImages={c.max_images}
          isAdmin={isAdmin}
          onChanged={load}
        />

        <section className="card mb-6 p-5 sm:p-6">
          <h2 className="mb-4 text-lg font-semibold">Visit history</h2>
          <VisitHistory
            customerId={c.id}
            visits={visits}
            maxVisits={c.max_visits}
            isAdmin={isAdmin}
            onAddClick={() => setAdding(true)}
            onChanged={load}
          />
        </section>

        <section className="card p-5 sm:p-6">
          <h2 className="mb-4 text-lg font-semibold">Call history</h2>
          <CallHistory
            customerId={c.id}
            calls={calls}
            maxCalls={c.max_calls}
            isAdmin={isAdmin}
            onAddClick={() => setAddingCall(true)}
            onChanged={load}
          />
        </section>

        <AddVisitModal open={adding} customerId={c.id} onClose={() => setAdding(false)} onSaved={load} />
        <AddCallModal open={addingCall} customerId={c.id} onClose={() => setAddingCall(false)} onSaved={load} />

        <Modal open={confirmDelete} onClose={() => setConfirmDelete(false)} title="Delete customer?">
          <p className="text-sm text-navy-700">
            <strong>{c.business_name}</strong> and all of its visit records will be permanently deleted. This cannot be undone.
          </p>
          <div className="mt-5 flex justify-end gap-3">
            <button className="btn-secondary" onClick={() => setConfirmDelete(false)} disabled={deleting}>Cancel</button>
            <button className="btn-danger" onClick={remove} disabled={deleting}>Delete customer</button>
          </div>
        </Modal>
      </div>

      {/* Print view: only this is visible in @media print. */}
      <PrintCustomer customer={c} visits={visits} calls={calls} />
    </>
  );
}
