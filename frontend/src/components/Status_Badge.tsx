import type { CustomerStatus } from "../types";
import { CUSTOMER_STATUS_LABELS } from "../utils/constants";

export default function CustomerStatusBadge({
  status,
}: {
  status: string | null | undefined | "";
}) {
  if (!status) return null;

  const styles: Record<CustomerStatus, string> = {
    active: "border-blue-200 bg-blue-50 text-blue-700",
    former: "border-yellow-200 bg-[#FEF3C7] text-yellow-700",
    none: "border-slate-200 bg-slate-50 text-slate-600",
  };

  return (
    <span
      className={`inline-block whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-medium ${styles[status]}`}
    >
      {CUSTOMER_STATUS_LABELS[status as CustomerStatus]}
    </span>
  );
}