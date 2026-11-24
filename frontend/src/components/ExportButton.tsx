import { Download, Loader2 } from "lucide-react";

interface ExportButtonProps {
  onClick: () => void;
  loading: boolean;
  count: number;
}

export default function ExportButton({ onClick, loading, count }: ExportButtonProps) {
  return (
    <button type="button" onClick={onClick} disabled={loading} className="btn-primary">
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
      Export XLSX{count > 0 ? ` (${count})` : ""}
    </button>
  );
}
