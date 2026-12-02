import { useMemo, useState } from "react";
import { Download, FileSpreadsheet, FileUp, Loader2, Upload, XCircle } from "lucide-react";
import Modal from "./Modal";
import { customersApi, type BulkImportPreview, type BulkImportRow } from "../services/api";
import { getErrorMessage } from "../utils/errors";

interface Props {
  open: boolean;
  onClose: () => void;
  onImported: (count: number) => void;
}

export default function BulkCustomerImportModal({ open, onClose, onImported }: Props) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<BulkImportPreview | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const validRows = useMemo(() => preview?.rows.filter((row) => row.valid) ?? [], [preview]);

  const reset = () => {
    setFile(null);
    setPreview(null);
    setError(null);
  };

  const close = () => {
    if (busy) return;
    reset();
    onClose();
  };

  const previewFile = async () => {
    if (!file) {
      setError("Choose an Excel file first.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const result = await customersApi.previewBulkImport(file);
      setPreview(result);
      if (result.total === 0) setError("No customer records found. Blank rows are ignored.");
    } catch (err) {
      setError(getErrorMessage(err, "Unable to read the Excel file."));
    } finally {
      setBusy(false);
    }
  };

  const importRows = async () => {
    if (!validRows.length) return;
    setBusy(true);
    setError(null);
    try {
      const result = await customersApi.confirmBulkImport(validRows);
      reset();
      onImported(result.created_count);
    } catch (err) {
      setError(getErrorMessage(err, "Import failed. Please preview the file again."));
    } finally {
      setBusy(false);
    }
  };

  const describeErrors = (row: BulkImportRow) =>
    Object.entries(row.errors).map(([key, value]) =>
      `${key.replaceAll("_", " ")}: ${Array.isArray(value) ? value.join(", ") : String(value)}`
    ).join(" · ");

  return (
    <Modal open={open} title="Bulk Customer Import" onClose={close} wide>
      <div className="space-y-5">
        <div className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-semibold text-navy-900">Excel template</p>
            <p className="mt-1 text-sm text-navy-600">
              Business Name, Customer Name, Phone Number, City and State.
            </p>
          </div>
          <button
            type="button"
            className="btn-secondary shrink-0"
            onClick={() => customersApi.downloadBulkImportTemplate().catch((err) =>
              setError(getErrorMessage(err, "Template download failed."))
            )}
          >
            <Download className="h-4 w-4" /> Download template
          </button>
        </div>

        <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-line bg-white px-5 py-8 text-center hover:border-navy-300">
          <FileSpreadsheet className="mb-2 h-9 w-9 text-emerald-600" />
          <span className="font-semibold text-navy-900">{file?.name ?? "Choose an Excel file"}</span>
          <span className="mt-1 text-sm text-navy-500">.xlsx only · Maximum 10 MB</span>
          <input
            type="file"
            accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            className="sr-only"
            onChange={(event) => {
              setError(null);
              setPreview(null);
              const selected = event.target.files?.[0] ?? null;
              if (selected && !selected.name.toLowerCase().endsWith(".xlsx")) {
                setFile(null);
                setError("Please select an .xlsx file.");
              } else {
                setFile(selected);
              }
            }}
          />
        </label>

        <div className="flex justify-end">
          <button type="button" className="btn-secondary" disabled={!file || busy} onClick={previewFile}>
            {busy && !preview ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileUp className="h-4 w-4" />}
            Preview records
          </button>
        </div>

        {error && <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div>}

        {preview && (
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-lg bg-surface p-3"><p className="text-xs text-navy-500">Total</p><p className="mt-1 text-xl font-bold">{preview.total}</p></div>
              <div className="rounded-lg bg-emerald-50 p-3"><p className="text-xs text-emerald-700">Valid</p><p className="mt-1 text-xl font-bold text-emerald-800">{preview.valid_count}</p></div>
              <div className="rounded-lg bg-rose-50 p-3"><p className="text-xs text-rose-700">Invalid</p><p className="mt-1 text-xl font-bold text-rose-800">{preview.invalid_count}</p></div>
            </div>

            <div className="max-h-80 overflow-auto rounded-lg border border-line">
              <table className="min-w-full divide-y divide-line text-left text-sm">
                <thead className="sticky top-0 bg-surface text-xs uppercase text-navy-500">
                  <tr>
                    <th className="px-3 py-2">Row</th><th className="px-3 py-2">Business</th>
                    <th className="px-3 py-2">Customer</th><th className="px-3 py-2">Phone</th>
                    <th className="px-3 py-2">City</th><th className="px-3 py-2">State</th><th className="px-3 py-2">Validation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {preview.rows.map((row) => (
                    <tr key={row.row_number} className={!row.valid ? "bg-rose-50/60" : ""}>
                      <td className="whitespace-nowrap px-3 py-2">{row.row_number}</td>
                      <td className="px-3 py-2">{row.data.business_name || "—"}</td>
                      <td className="px-3 py-2">{row.data.contact_person || "—"}</td>
                      <td className="px-3 py-2">{row.data.phone_number || "—"}</td>
                      <td className="px-3 py-2">{row.data.city || "—"}</td>
                      <td className="px-3 py-2">{row.data.state || "—"}</td>
                      <td className="min-w-40 px-3 py-2">
                        {row.valid ? <span className="text-emerald-700">Valid</span> : (
                          <span className="inline-flex items-start gap-1 text-rose-700" title={describeErrors(row)}>
                            <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />{describeErrors(row) || "Invalid"}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <p className="text-xs text-navy-500">
              Blank rows are ignored. Invalid rows are skipped. Existing customers are never changed.
            </p>
            <div className="flex flex-col-reverse justify-between gap-2 border-t border-line pt-4 sm:flex-row">
              <button type="button" className="btn-secondary" disabled={busy} onClick={reset}>Choose another file</button>
              <button type="button" className="btn-primary" disabled={!validRows.length || busy} onClick={importRows}>
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                Import {validRows.length} customer{validRows.length === 1 ? "" : "s"}
              </button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
