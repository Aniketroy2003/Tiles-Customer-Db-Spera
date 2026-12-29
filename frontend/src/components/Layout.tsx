import { Home, LogOut, Users } from "lucide-react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { useToast } from "../hooks/useToast";

const navClass = ({ isActive }: { isActive: boolean }) =>
  `inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
    isActive ? "bg-navy text-white" : "text-navy-500 hover:bg-white hover:text-navy"
  }`;

export default function Layout() {
  const { user, isAdmin, logout } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();

  const onLogout = async () => {
    try {
      await logout();
    } finally {
      navigate("/login", { replace: true });
      notify("success", "You have been signed out.");
    }
  };

  return (
    <div className="min-h-screen overflow-x-clip">
      <header className="no-print border-b border-line bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-4 gap-y-2.5 px-4 py-3 sm:gap-x-6 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <div className="h-8 w-8 shrink-0 rounded-lg bg-gradient-to-br from-accent to-orange-700 sm:h-9 sm:w-9" aria-hidden />
            <div className="min-w-0 leading-tight">
              <p className="truncate text-base font-semibold sm:text-lg">Spera Tiles CRM</p>
              <p className="truncate font-mono text-[10px] uppercase tracking-[0.18em] text-navy-500">SPERA Vitrified LLP</p>
            </div>
          </div>

          <nav className="order-3 flex w-full items-center gap-1 overflow-x-auto md:order-none md:w-auto" aria-label="Main">
            <NavLink to="/" end className={navClass}>
              <Home className="h-4 w-4 shrink-0" /> Customers
            </NavLink>
            {isAdmin && (
              <NavLink to="/users" className={navClass}>
                <Users className="h-4 w-4 shrink-0" /> Users
              </NavLink>
            )}
          </nav>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <div className="hidden text-right leading-tight sm:block">
              <p className="text-sm font-semibold">{user?.full_name}</p>
              <p className="font-mono text-[10px] uppercase tracking-[0.15em] text-navy-500">{user?.role}</p>
            </div>
            <button onClick={onLogout} className="btn-secondary px-3 py-1.5 text-xs sm:px-4 sm:py-2 sm:text-sm" aria-label="Logout">
              <LogOut className="h-4 w-4" />
              <span>Logout</span>
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-5 sm:px-6 sm:py-8 print:max-w-none print:p-0">
        <Outlet />
      </main>
    </div>
  );
}
