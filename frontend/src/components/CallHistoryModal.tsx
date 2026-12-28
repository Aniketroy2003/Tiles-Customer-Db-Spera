import { useCallback, useEffect, useState } from "react";
import { customersApi } from "../services/api";
import { useAuth } from "../hooks/useAuth";
import type { Call, Customer } from "../types";
import { getErrorMessage } from "../utils/errors";
import AddCallModal from "./AddCallModal";
import CallHistory from "./CallHistory";
import ErrorMessage from "./ErrorMessage";
import Modal from "./Modal";
import Spinner from "./Spinner";

interface CallHistoryModalProps {
  customer: Customer | null;
  onClose: () => void;
  /** Called after any change so the directory can refresh counters/latest call. */
  onChanged: () => void;
}

export default function CallHistoryModal({ customer, onClose, onChanged }: CallHistoryModalProps) {
  const { isAdmin } = useAuth();
  const [calls, setCalls] = useState<Call[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const customerId = customer?.id;

  const load = useCallback(async () => {
    if (customerId === undefined) return;
    setError(null);
    try {
      setCalls(await customersApi.calls(customerId));
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }, [customerId]);

  useEffect(() => {
    setCalls(null);
    setAdding(false);
    void load();
  }, [load]);

  const refresh = async () => {
    await load();
    onChanged();
  };

  return (
    <Modal open={customer !== null} onClose={onClose} title={customer ? `Call history — ${customer.business_name}` : "Call history"} wide>
      {customer && (
        <>
          {error && <ErrorMessage message={error} onRetry={load} />}
          {!error && calls === null && <Spinner />}
          {calls && (
            <CallHistory
              customerId={customer.id}
              calls={calls}
              maxCalls={customer.max_calls}
              isAdmin={isAdmin}
              onAddClick={() => setAdding(true)}
              onChanged={refresh}
            />
          )}
          <AddCallModal open={adding} customerId={customer.id} onClose={() => setAdding(false)} onSaved={refresh} />
        </>
      )}
    </Modal>
  );
}
