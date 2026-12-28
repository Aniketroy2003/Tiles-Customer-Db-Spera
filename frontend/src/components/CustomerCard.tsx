import { ArrowRight, FileText, MapPin, Phone, Plus } from "lucide-react";
import { Link } from "react-router-dom";
import type { Customer } from "../types";
import { formatDate, formatPhone } from "../utils/format";
import VerdictBadge from "./VerdictBadge";
import CustomerStatusBadge from "./Status_Badge";

interface CustomerCardProps {
  customer: Customer;
  selected: boolean;
  selectable?: boolean;
  onToggleSelect: (id: number) => void;
  onOpenVisits: (customer: Customer) => void;
  onOpenCalls: (customer: Customer) => void;
}

export default function CustomerCard({ customer, selected, selectable = true, onToggleSelect, onOpenVisits, onOpenCalls }: CustomerCardProps) {
  const c = customer;
  return (
    <article
      className={`card flex flex-col p-5 transition-shadow hover:shadow-md ${selected ? "border-navy ring-1 ring-navy" : ""}`}
    >
      <div className="flex items-start gap-3">
        {selectable && (
          <input
            type="checkbox"
            className="mt-1.5 h-4 w-4 shrink-0 accent-navy"
            checked={selected}
            onChange={() => onToggleSelect(c.id)}
            aria-label={`Select ${c.business_name}`}
          />
        )}
        <div className="min-w-0 flex-1">
          <h3 className="break-words text-lg font-semibold leading-snug">{c.business_name}</h3>
          <div className="flex flex-wrap items-center gap-2"><p className="truncate text-navy-500">{c.contact_person}</p>
          <CustomerStatusBadge status={c.customer_status} /></div>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1.5">
          <button
            type="button"
            onClick={() => onOpenVisits(c)}
            aria-label={`Open visit history for ${c.business_name}`}
            title="Open visit history / add visit"
            className="inline-flex shrink-0 items-center gap-1 rounded-md border border-line bg-white px-2 py-1 font-mono text-xs font-medium hover:border-navy"
          >
            <Plus className="h-3 w-3 text-accent" />
            {c.visit_count} {c.visit_count === 1 ? "visit" : "visits"}
          </button>
          <button
            type="button"
            onClick={() => onOpenCalls(c)}
            aria-label={`Open call history for ${c.business_name}`}
            title="Open call history / add call"
            className="inline-flex shrink-0 items-center gap-1 rounded-md border border-line bg-white px-2 py-1 font-mono text-xs font-medium hover:border-navy"
          >
            <Plus className="h-3 w-3 text-accent" />
            {c.call_count} {c.call_count === 1 ? "call" : "calls"}
          </button>
        </div>
      </div>

      <ul className="mb-4 mt-4 space-y-2 text-sm text-navy-700">
        {c.gst_number && (
          <li className="flex items-center gap-2">
            <FileText className="h-4 w-4 shrink-0 text-navy-300" />
            <span className="break-all font-mono text-xs">{c.gst_number}</span>
          </li>
        )}
        <li className="flex items-center gap-2">
          <MapPin className="h-4 w-4 shrink-0 text-navy-300" />
          {c.city}, {c.state}
        </li>
        <li className="flex items-center gap-2">
          <Phone className="h-4 w-4 shrink-0 text-navy-300" />
          <span className="font-mono text-xs">{formatPhone(c.country_code, c.phone_number)}</span>
        </li>
      </ul>

      <div className="mt-auto flex items-end justify-between gap-2 border-t border-line pt-3 text-sm">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-navy-500">
              Last visit: <span className="font-medium text-navy">{formatDate(c.latest_visit_date)}</span>
            </span>
            <VerdictBadge verdict={c.latest_visit_verdict} />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-navy-500">
              Last call: <span className="font-medium text-navy">{formatDate(c.latest_call_date)}</span>
            </span>
            <VerdictBadge verdict={c.latest_call_verdict} />
          </div>
        </div>
        <Link
          to={`/customers/${c.id}`}
          className="inline-flex shrink-0 items-center gap-1 font-medium text-navy-500 hover:text-navy"
        >
          Open <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </article>
  );
}
