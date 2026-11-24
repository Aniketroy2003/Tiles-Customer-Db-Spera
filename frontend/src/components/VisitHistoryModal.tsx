import { useCallback, useEffect, useState } from "react";
import { customersApi } from "../services/api";
import { useAuth } from "../hooks/useAuth";
import type { Customer, Visit } from "../types";
import { getErrorMessage } from "../utils/errors";
import AddVisitModal from "./AddVisitModal";
import ErrorMessage from "./ErrorMessage";
import Modal from "./Modal";
import Spinner from "./Spinner";
import VisitHistory from "./VisitHistory";

interface VisitHistoryModalProps {
  customer: Customer | null;
  onClose: () => void;
  /** Called after any change so the directory can refresh counters/latest visit. */
  onChanged: () => void;
}

export default function VisitHistoryModal({ customer, onClose, onChanged }: VisitHistoryModalProps) {
  const { isAdmin } = useAuth();
  const [visits, setVisits] = useState<Visit[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const customerId = customer?.id;

  const load = useCallback(async () => {
    if (customerId === undefined) return;
    setError(null);
    try {
      setVisits(await customersApi.visits(customerId));
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }, [customerId]);

  useEffect(() => {
    setVisits(null);
    setAdding(false);
    void load();
  }, [load]);

  const refresh = async () => {
    await load();
    onChanged();
  };

  return (
    <Modal open={customer !== null} onClose={onClose} title={customer ? `Visit history — ${customer.business_name}` : "Visit history"} wide>
      {customer && (
        <>
          {error && <ErrorMessage message={error} onRetry={load} />}
          {!error && visits === null && <Spinner />}
          {visits && (
            <VisitHistory
              customerId={customer.id}
              visits={visits}
              maxVisits={customer.max_visits}
              isAdmin={isAdmin}
              onAddClick={() => setAdding(true)}
              onChanged={refresh}
            />
          )}
          <AddVisitModal open={adding} customerId={customer.id} onClose={() => setAdding(false)} onSaved={refresh} />
        </>
      )}
    </Modal>
  );
}
