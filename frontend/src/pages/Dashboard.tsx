// import axios from "axios";
// import { Plus } from "lucide-react";
// import { useCallback, useEffect, useMemo, useRef, useState } from "react";
// import { Link } from "react-router-dom";
// import CustomerCard from "../components/CustomerCard";
// import CustomerSelection from "../components/CustomerSelection";
// import ErrorMessage from "../components/ErrorMessage";
// import Pagination from "../components/Pagination";
// import SearchBar from "../components/SearchBar";
// import Spinner from "../components/Spinner";
// import VisitHistoryModal from "../components/VisitHistoryModal";
// import { useAuth } from "../hooks/useAuth";
// import { useDebounce } from "../hooks/useDebounce";
// import { useToast } from "../hooks/useToast";
// import { customersApi, exportApi } from "../services/api";
// import type { Customer, Paginated } from "../types";
// import { CUSTOMER_STATUS_LABELS, INDIAN_STATES, PAGE_SIZE, VERDICT_LABELS } from "../utils/constants";
// import { getErrorMessage } from "../utils/errors";

// export default function Dashboard() {
//   const { user, isAdmin } = useAuth();
//   const { notify } = useToast();

//   const [searchInput, setSearchInput] = useState("");
//   const search = useDebounce(searchInput.trim(), 350);
//   const [stateFilter, setStateFilter] = useState("");
//   const [verdictFilter, setVerdictFilter] = useState("");
//   const [page, setPage] = useState(1);

//   const [data, setData] = useState<Paginated<Customer> | null>(null);
//   const [loading, setLoading] = useState(true);
//   const [error, setError] = useState<string | null>(null);

//   // Selection survives page changes and is keyed by customer id.
//   const [selected, setSelected] = useState<Set<number>>(new Set());
//   const [selectingAll, setSelectingAll] = useState(false);
//   const [exporting, setExporting] = useState(false);
//   const [visitsFor, setVisitsFor] = useState<Customer | null>(null);

//   const requestId = useRef(0);
//   const filters = useMemo(
//     () => ({ search, state: stateFilter, verdict: verdictFilter }),
//     [search, stateFilter, verdictFilter],
//   );
//   const isFiltered = Boolean(search || stateFilter || verdictFilter);

//   const load = useCallback(async () => {
//     const id = ++requestId.current;
//     setLoading(true);
//     setError(null);
//     try {
//       const res = await customersApi.list({ ...filters, page, page_size: PAGE_SIZE });
//       if (id === requestId.current) setData(res);
//     } catch (err) {
//       if (id !== requestId.current) return;
//       // Page past the end (e.g. after deletions) -> go back to the first page.
//       if (axios.isAxiosError(err) && err.response?.status === 404 && page > 1) setPage(1);
//       else setError(getErrorMessage(err));
//     } finally {
//       if (id === requestId.current) setLoading(false);
//     }
//   }, [filters, page]);

//   useEffect(() => {
//     void load();
//   }, [load]);

//   const customers = data?.results ?? [];
//   const pageSelectedCount = customers.filter((c) => selected.has(c.id)).length;

//   const toggleOne = (id: number) =>
//     setSelected((prev) => {
//       const next = new Set(prev);
//       if (next.has(id)) next.delete(id);
//       else next.add(id);
//       return next;
//     });

//   const togglePage = () =>
//     setSelected((prev) => {
//       const next = new Set(prev);
//       const everySelected = customers.every((c) => next.has(c.id));
//       customers.forEach((c) => (everySelected ? next.delete(c.id) : next.add(c.id)));
//       return next;
//     });

//   const selectAllMatching = async () => {
//     setSelectingAll(true);
//     try {
//       const res = await customersApi.ids(filters);
//       setSelected(new Set(res.ids));
//       notify("success", `Selected ${res.count} matching customer${res.count === 1 ? "" : "s"}.`);
//     } catch (err) {
//       notify("error", getErrorMessage(err));
//     } finally {
//       setSelectingAll(false);
//     }
//   };

//   const exportSelected = async () => {
//     if (selected.size === 0) {
//       notify("error", "No customers selected. Tick at least one customer to export.");
//       return;
//     }
//     setExporting(true);
//     try {
//       await exportApi.customersXlsx([...selected]);
//       notify("success", `Exported ${selected.size} customer${selected.size === 1 ? "" : "s"} to XLSX.`);
//     } catch (err) {
//       notify("error", getErrorMessage(err, "Export failed."));
//     } finally {
//       setExporting(false);
//     }
//   };

//   const firstName = user?.first_name || user?.username || "";

//   return (
//     <div>
//       <div className="mb-6 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
//         <div>
//           <p className="eyebrow">Customer directory</p>
//           <h1 className="mt-2 text-4xl font-bold tracking-tight">Hello, {firstName}</h1>
//           <p className="mt-2 text-lg text-navy-700">
//             {data
//               ? `${data.count} customer${data.count === 1 ? "" : "s"} ${isFiltered ? "match your search" : "in your catalog"}.`
//               : "Loading customers…"}
//           </p>
//         </div>
//         <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
//           <SearchBar
//             value={searchInput}
//             onChange={(v) => {
//               setSearchInput(v);
//               setPage(1);
//             }}
//           />
//           <Link to="/customers/new" className="btn-primary">
//             <Plus className="h-4 w-4" /> New Customer
//           </Link>
//         </div>
//       </div>

//       <div className="mb-4 flex flex-wrap gap-3">
//         <select
//           aria-label="Filter by state"
//           className="input w-auto"
//           value={stateFilter}
//           onChange={(e) => {
//             setStateFilter(e.target.value);
//             setPage(1);
//           }}
//         >
//           <option value="">All states</option>
//           {INDIAN_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
//         </select>
//         <select
//           aria-label="Filter by latest verdict"
//           className="input w-auto"
//           value={verdictFilter}
//           onChange={(e) => {
//             setVerdictFilter(e.target.value);
//             setPage(1);
//           }}
//         >
//           <option value="">Any latest verdict</option>
//           {Object.entries(VERDICT_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
//           <option value="NONE">No visits yet</option>
//         </select>
//       </div>

//       <CustomerSelection
//         pageCount={customers.length}
//         pageSelectedCount={pageSelectedCount}
//         totalMatching={data?.count ?? 0}
//         selectedCount={selected.size}
//         selectingAll={selectingAll}
//         exporting={exporting}
//         onTogglePage={togglePage}
//         onSelectAllMatching={selectAllMatching}
//         onClear={() => setSelected(new Set())}
//         onExport={exportSelected}
//       />

//       <div className="mt-6">
//         {error && <ErrorMessage message={error} onRetry={load} />}
//         {loading && !data && <Spinner label="Loading customers…" />}
//         {data && customers.length === 0 && !loading && (
//           <div className="card p-10 text-center text-navy-500">
//             {isFiltered ? "No customers match your search or filters." : "No customers yet. Add your first customer."}
//           </div>
//         )}
//         {customers.length > 0 && (
//           <div className={`grid gap-5 sm:grid-cols-2 xl:grid-cols-3 ${loading ? "opacity-60" : ""}`}>
//             {customers.map((c) => (
//               <CustomerCard
//                 key={c.id}
//                 customer={c}
//                 selected={selected.has(c.id)}
//                 onToggleSelect={toggleOne}
//                 onOpenVisits={setVisitsFor}
//               />
//             ))}
//           </div>
//         )}
//         {data && <Pagination page={page} pageSize={PAGE_SIZE} total={data.count} onChange={setPage} />}
//       </div>

//       <VisitHistoryModal
//         customer={visitsFor}
//         onClose={() => setVisitsFor(null)}
//         onChanged={() => {
//           void load();
//         }}
//       />
//     </div>
//   );
// }



import axios from "axios";
import { Plus, Upload } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";

import CustomerCard from "../components/CustomerCard";
import CustomerSelection from "../components/CustomerSelection";
import ErrorMessage from "../components/ErrorMessage";
import Pagination from "../components/Pagination";
import SearchBar from "../components/SearchBar";
import Spinner from "../components/Spinner";
import CallHistoryModal from "../components/CallHistoryModal";
import VisitHistoryModal from "../components/VisitHistoryModal";
import BulkCustomerImportModal from "../components/BulkCustomerImportModal";

import { useAuth } from "../hooks/useAuth";
import { useDebounce } from "../hooks/useDebounce";
import { useToast } from "../hooks/useToast";

import { customersApi, exportApi } from "../services/api";
import type { Customer, Paginated } from "../types";
import { CUSTOMER_STATUS_LABELS, INDIAN_STATES, PAGE_SIZE, VERDICT_LABELS } from "../utils/constants";
import { getErrorMessage } from "../utils/errors";

export default function Dashboard() {
  const { user, isAdmin } = useAuth();
  const { notify } = useToast();

  const [searchInput, setSearchInput] = useState("");
  const search = useDebounce(searchInput.trim(), 350);
  const [stateFilter, setStateFilter] = useState("");
  const [verdictFilter, setVerdictFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);

  const [data, setData] = useState<Paginated<Customer> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [selectingAll, setSelectingAll] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [visitsFor, setVisitsFor] = useState<Customer | null>(null);
  const [callsFor, setCallsFor] = useState<Customer | null>(null);

  // Bulk import modal state
  const [bulkImportOpen, setBulkImportOpen] = useState(false);

  const requestId = useRef(0);

  const filters = useMemo(
    () => ({
      search,
      state: stateFilter,
      verdict: verdictFilter,
      customer_status: statusFilter,
    }),
    [search, stateFilter, verdictFilter, statusFilter],
  );

  const isFiltered = Boolean(search || stateFilter || verdictFilter || statusFilter);

  const load = useCallback(async () => {
    const id = ++requestId.current;
    setLoading(true);
    setError(null);

    try {
      const res = await customersApi.list({
        ...filters,
        page,
        page_size: PAGE_SIZE,
      });

      if (id === requestId.current) setData(res);
    } catch (err) {
      if (id !== requestId.current) return;

      if (
        axios.isAxiosError(err) &&
        err.response?.status === 404 &&
        page > 1
      ) {
        setPage(1);
      } else {
        setError(getErrorMessage(err));
      }
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [filters, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const customers = data?.results ?? [];

  const pageSelectedCount = customers.filter((c) =>
    selected.has(c.id)
  ).length;

  const toggleOne = (id: number) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const togglePage = () =>
    setSelected((prev) => {
      const next = new Set(prev);
      const everySelected = customers.every((c) => next.has(c.id));

      customers.forEach((c) =>
        everySelected ? next.delete(c.id) : next.add(c.id)
      );

      return next;
    });

  const selectAllMatching = async () => {
    setSelectingAll(true);

    try {
      const res = await customersApi.ids(filters);
      setSelected(new Set(res.ids));

      notify(
        "success",
        `Selected ${res.count} matching customer${res.count === 1 ? "" : "s"}.`
      );
    } catch (err) {
      notify("error", getErrorMessage(err));
    } finally {
      setSelectingAll(false);
    }
  };

  const exportSelected = async () => {
    if (selected.size === 0) {
      notify("error", "No customers selected. Tick at least one customer to export.");
      return;
    }

    setExporting(true);

    try {
      await exportApi.customersXlsx([...selected]);

      notify(
        "success",
        `Exported ${selected.size} customer${selected.size === 1 ? "" : "s"} to XLSX.`
      );
    } catch (err) {
      notify("error", getErrorMessage(err, "Export failed."));
    } finally {
      setExporting(false);
    }
  };

  const firstName = user?.first_name || user?.username || "";

  return (
    <div>
      <div className="mb-6 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="eyebrow">Customer directory</p>

          <h1 className="mt-2 text-4xl font-bold tracking-tight">
            Hello, {firstName}
          </h1>

          <p className="mt-2 text-lg text-navy-700">
            {data
              ? `${data.count} customer${data.count === 1 ? "" : "s"} ${
                  isFiltered ? "match your search" : "in your catalog"
                }.`
              : "Loading customers…"}
          </p>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <SearchBar
            value={searchInput}
            onChange={(v) => {
              setSearchInput(v);
              setPage(1);
            }}
          />

          <div className="flex gap-2">
            <button
              type="button"
              className="btn-secondary whitespace-nowrap"
              onClick={() => setBulkImportOpen(true)}
            >
              <Upload className="h-4 w-4" />
              Bulk Upload
            </button>

            <Link
              to="/customers/new"
              className="btn-primary whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              New Customer
            </Link>
          </div>
        </div>
      </div>

      <div className="mb-4 flex flex-wrap gap-3">
        <select
          aria-label="Filter by state"
          className="input w-auto"
          value={stateFilter}
          onChange={(e) => {
            setStateFilter(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All states</option>
          {INDIAN_STATES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by latest verdict"
          className="input w-auto"
          value={verdictFilter}
          onChange={(e) => {
            setVerdictFilter(e.target.value);
            setPage(1);
          }}
        >
          <option value="">Any latest verdict</option>

          {Object.entries(VERDICT_LABELS).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}

          <option value="NONE">No visits yet</option>
        </select>

        <select
          aria-label="Filter by customer status"
          className="input w-auto"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
        >
          <option value="">Any customer status</option>

          {Object.entries(CUSTOMER_STATUS_LABELS).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
      </div>

      {isAdmin && (
        <CustomerSelection
          pageCount={customers.length}
          pageSelectedCount={pageSelectedCount}
          totalMatching={data?.count ?? 0}
          selectedCount={selected.size}
          selectingAll={selectingAll}
          exporting={exporting}
          onTogglePage={togglePage}
          onSelectAllMatching={selectAllMatching}
          onClear={() => setSelected(new Set())}
          onExport={exportSelected}
        />
      )}

      <div className="mt-6">
        {error && <ErrorMessage message={error} onRetry={load} />}

        {loading && !data && <Spinner label="Loading customers…" />}

        {data && customers.length === 0 && !loading && (
          <div className="card p-10 text-center text-navy-500">
            {isFiltered
              ? "No customers match your search or filters."
              : "No customers yet. Add your first customer."}
          </div>
        )}

        {customers.length > 0 && (
          <div
            className={`grid gap-5 sm:grid-cols-2 xl:grid-cols-3 ${
              loading ? "opacity-60" : ""
            }`}
          >
            {customers.map((c) => (
              <CustomerCard
                key={c.id}
                customer={c}
                selected={selected.has(c.id)}
                selectable={isAdmin}
                onToggleSelect={toggleOne}
                onOpenVisits={setVisitsFor}
                onOpenCalls={setCallsFor}
              />
            ))}
          </div>
        )}

        {data && (
          <Pagination
            page={page}
            pageSize={PAGE_SIZE}
            total={data.count}
            onChange={setPage}
          />
        )}
      </div>

      <VisitHistoryModal
        customer={visitsFor}
        onClose={() => setVisitsFor(null)}
        onChanged={() => {
          void load();
        }}
      />

      <CallHistoryModal
        customer={callsFor}
        onClose={() => setCallsFor(null)}
        onChanged={() => {
          void load();
        }}
      />

      {/* Bulk Customer Import Modal */}
      <BulkCustomerImportModal
        open={bulkImportOpen}
        onClose={() => setBulkImportOpen(false)}
        onImported={(count) => {
          setBulkImportOpen(false);
          setSelected(new Set());
          void load();
          notify(
            "success",
            `${count} customers imported successfully.`
          );
        }}
      />
    </div>
  );
}
