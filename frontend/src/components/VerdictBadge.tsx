import type { Verdict } from "../types";
import { VERDICT_LABELS } from "../utils/constants";

export default function VerdictBadge({ verdict }: { verdict: Verdict | "" | null | undefined }) {
  if (!verdict) return null;
  const style =
    verdict === "INTERESTED"
      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
      : "border-rose-200 bg-rose-50 text-rose-700";
  return (
    <span className={`inline-block whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-medium ${style}`}>
      {VERDICT_LABELS[verdict]}
    </span>
  );
}
