import { ArrowLeft } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import CustomerForm from "../components/CustomerForm";
import ErrorMessage from "../components/ErrorMessage";
import Spinner from "../components/Spinner";
import { useToast } from "../hooks/useToast";
import { customersApi } from "../services/api";
import type { Customer, CustomerInput } from "../types";
import { getErrorMessage } from "../utils/errors";

/** /customers/new (create) and /customers/:id/edit (edit) share this page and one form. */
export default function CustomerFormPage() {
  const { id } = useParams();
  const editing = id !== undefined;
  const navigate = useNavigate();
  const { notify } = useToast();
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [loading, setLoading] = useState(editing);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!editing) return;
    let active = true;
    setLoading(true);
    customersApi
      .get(id)
      .then((c) => active && setCustomer(c))
      .catch((err) => active && setError(getErrorMessage(err)))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [editing, id]);

  const submit = async (data: CustomerInput, pendingImages: File[]) => {
    // Edit = PATCH on the same id, so an edit can never create a second customer.
    const saved = editing ? await customersApi.update(id, data) : await customersApi.create(data);
    if (pendingImages.length > 0) {
      try {
        await customersApi.uploadImages(saved.id, pendingImages);
      } catch (err) {
        notify("error", `Customer saved, but image upload failed: ${getErrorMessage(err)}`);
        navigate(`/customers/${saved.id}`);
        return;
      }
    }
    notify("success", editing ? "Customer updated." : "Customer created.");
    navigate(`/customers/${saved.id}`);
  };

  return (
    <div className="mx-auto max-w-3xl">
      <Link to={editing ? `/customers/${id}` : "/"} className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-navy-500 hover:text-navy">
        <ArrowLeft className="h-4 w-4" /> Back
      </Link>
      <h1 className="mb-6 text-3xl font-bold tracking-tight">{editing ? "Edit customer" : "New customer"}</h1>
      {loading && <Spinner />}
      {error && <ErrorMessage message={error} />}
      {!loading && !error && (
        <CustomerForm
          key={customer?.id ?? "new"}
          initial={customer ?? undefined}
          submitLabel={editing ? "Save changes" : "Create customer"}
          onSubmit={submit}
          onCancel={() => navigate(editing ? `/customers/${id}` : "/")}
        />
      )}
    </div>
  );
}
