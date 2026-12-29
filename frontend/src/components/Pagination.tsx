import { ChevronLeft, ChevronRight } from "lucide-react";

interface PaginationProps {
  page: number;
  pageSize: number;
  total: number;
  onChange: (page: number) => void;
}

export default function Pagination({ page, pageSize, total, onChange }: PaginationProps) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return null;
  return (
    <nav className="flex items-center justify-between gap-2 pt-6 sm:gap-3" aria-label="Pagination">
      <button className="btn-secondary px-3 py-1.5 text-xs sm:px-4 sm:py-2 sm:text-sm" disabled={page <= 1} onClick={() => onChange(page - 1)}>
        <ChevronLeft className="h-4 w-4" /> Previous
      </button>
      <span className="text-center font-mono text-xs text-navy-500">
        Page {page} of {pages}
      </span>
      <button className="btn-secondary px-3 py-1.5 text-xs sm:px-4 sm:py-2 sm:text-sm" disabled={page >= pages} onClick={() => onChange(page + 1)}>
        Next <ChevronRight className="h-4 w-4" />
      </button>
    </nav>
  );
}
