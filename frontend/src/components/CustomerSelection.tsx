import { Loader2 } from "lucide-react";
import ExportButton from "./ExportButton";

interface CustomerSelectionProps {
  pageCount: number; // customers shown on this page
  pageSelectedCount: number; // how many of those are selected
  totalMatching: number; // all customers matching current search/filter
  selectedCount: number; // selected across all pages
  selectingAll: boolean;
  exporting: boolean;
  onTogglePage: () => void;
  onSelectAllMatching: () => void;
  onClear: () => void;
  onExport: () => void;
}

export default function CustomerSelection(props: CustomerSelectionProps) {
  const {
    pageCount, pageSelectedCount, totalMatching, selectedCount, selectingAll, exporting,
    onTogglePage, onSelectAllMatching, onClear, onExport,
  } = props;
  const allOnPage = pageCount > 0 && pageSelectedCount === pageCount;

  return (
    <div className="card flex flex-wrap items-center gap-x-5 gap-y-3 px-4 py-3" aria-label="Selection toolbar">
      <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
        <input
          type="checkbox"
          className="h-4 w-4 accent-navy"
          checked={allOnPage}
          ref={(el) => {
            if (el) el.indeterminate = pageSelectedCount > 0 && !allOnPage;
          }}
          onChange={onTogglePage}
          disabled={pageCount === 0}
        />
        Select this page
      </label>

      <button
        type="button"
        className="inline-flex items-center gap-1 text-sm font-medium text-accent underline-offset-2 hover:underline disabled:opacity-50"
        onClick={onSelectAllMatching}
        disabled={totalMatching === 0 || selectingAll}
      >
        {selectingAll && <Loader2 className="h-3 w-3 animate-spin" />}
        Select all {totalMatching} matching
      </button>

      <span className="font-mono text-xs text-navy-500" aria-live="polite">
        {selectedCount} selected
      </span>
      {selectedCount > 0 && (
        <button type="button" onClick={onClear} className="text-sm font-medium text-navy-500 underline-offset-2 hover:underline">
          Clear selection
        </button>
      )}

      <div className="w-full sm:ml-auto sm:w-auto [&>button]:w-full sm:[&>button]:w-auto">
        <ExportButton onClick={onExport} loading={exporting} count={selectedCount} />
      </div>
    </div>
  );
}
