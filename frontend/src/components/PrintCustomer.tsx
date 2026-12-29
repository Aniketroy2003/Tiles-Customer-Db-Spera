import type { Call, Customer, Visit } from "../types";
import { VERDICT_LABELS } from "../utils/constants";
import { formatPhone, formatPrintDate, formatShortDate, formatTime } from "../utils/format";

interface PrintCustomerProps {
  customer: Customer;
  visits: Visit[];
  calls: Call[];
}

/**
 * A4 business-report layout. Hidden on screen; shown only by @media print
 * (the on-screen page and the app header carry print:hidden / no-print).
 */
export default function PrintCustomer({ customer: c, visits, calls }: PrintCustomerProps) {
  const rows: [string, string][] = [
    ["Business name", c.business_name],
    ["GST / Registration no.", c.gst_number || "—"],
    ["City", c.city],
    ["State", c.state],
    ["Contact person", c.contact_person],
    ["Salesperson", c.salesperson || "—"],
    ["Phone number", formatPhone(c.country_code, c.phone_number)],
  ];
  return (
    <div className="print-dossier hidden text-black print:block">
      <header className="mb-6 flex items-end justify-between border-b-2 border-black pb-3">
        <div>
          <h1 className="text-2xl font-bold">Spera Tiles CRM</h1>
          <p className="text-sm">Customer Dossier</p>
        </div>
        <p className="text-sm">Printed on {formatPrintDate()}</p>
      </header>

      <h2 className="mb-2 text-lg font-semibold">{c.business_name}</h2>
      <table className="mb-5 w-full border-collapse text-sm">
        <tbody>
          {rows.map(([label, value]) => (
            <tr key={label} className="border-b border-gray-400">
              <th className="w-1/3 py-1.5 pr-3 text-left font-semibold">{label}</th>
              <td className="py-1.5">{value}</td>
            </tr>
          ))}
          <tr className="border-b border-gray-400">
            <th className="py-1.5 pr-3 text-left align-top font-semibold">Remark</th>
            <td className="whitespace-pre-wrap py-1.5">{c.remark || "—"}</td>
          </tr>
        </tbody>
      </table>

      <h3 className="mb-2 text-base font-semibold">
        Visit history — {c.visit_count} {c.visit_count === 1 ? "visit" : "visits"}
      </h3>
      {visits.length === 0 ? (
        <p className="text-sm">No visits recorded.</p>
      ) : (
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-y-2 border-black text-left">
              <th className="py-1.5 pr-2">#</th>
              <th className="py-1.5 pr-2">Date</th>
              <th className="py-1.5 pr-2">Time</th>
              <th className="py-1.5 pr-2">Verdict</th>
              <th className="py-1.5 pr-2">Remark</th>
              <th className="py-1.5">Recorded by</th>
            </tr>
          </thead>
          <tbody>
            {visits.map((v) => (
              <tr key={v.id} className="border-b border-gray-400 align-top">
                <td className="py-1.5 pr-2">{v.visit_number}</td>
                <td className="whitespace-nowrap py-1.5 pr-2">{formatShortDate(v.visit_date)}</td>
                <td className="whitespace-nowrap py-1.5 pr-2">{formatTime(v.visit_time)}</td>
                <td className="py-1.5 pr-2">{VERDICT_LABELS[v.verdict]}</td>
                <td className="whitespace-pre-wrap py-1.5 pr-2">{v.remark || "—"}</td>
                <td className="py-1.5">{v.created_by_name || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <h3 className="mb-2 mt-6 text-base font-semibold">
        Call history — {c.call_count} {c.call_count === 1 ? "call" : "calls"}
      </h3>
      {calls.length === 0 ? (
        <p className="text-sm">No calls recorded.</p>
      ) : (
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-y-2 border-black text-left">
              <th className="py-1.5 pr-2">#</th>
              <th className="py-1.5 pr-2">Date</th>
              <th className="py-1.5 pr-2">Time</th>
              <th className="py-1.5 pr-2">Verdict</th>
              <th className="py-1.5 pr-2">Remark</th>
              <th className="py-1.5">Recorded by</th>
            </tr>
          </thead>
          <tbody>
            {calls.map((cl) => (
              <tr key={cl.id} className="border-b border-gray-400 align-top">
                <td className="py-1.5 pr-2">{cl.call_number}</td>
                <td className="whitespace-nowrap py-1.5 pr-2">{formatShortDate(cl.call_date)}</td>
                <td className="whitespace-nowrap py-1.5 pr-2">{formatTime(cl.call_time)}</td>
                <td className="py-1.5 pr-2">{VERDICT_LABELS[cl.verdict]}</td>
                <td className="whitespace-pre-wrap py-1.5 pr-2">{cl.remark || "—"}</td>
                <td className="py-1.5">{cl.created_by_name || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <footer className="mt-8 border-t border-gray-400 pt-2 text-xs">
        SPERA Vitrified LLP — confidential customer record.
      </footer>
    </div>
  );
}
