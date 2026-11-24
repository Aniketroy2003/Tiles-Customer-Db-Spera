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
    <div className="min-h-screen">
      <header className="no-print border-b border-line bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-lg bg-gradient-to-br from-accent to-orange-700" aria-hidden />
            <div className="leading-tight">
              <p className="text-lg font-semibold">TileCRM</p>
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-navy-500">Export &amp; Trade Dossier</p>
            </div>
          </div>

          <nav className="order-3 flex w-full items-center gap-1 md:order-none md:w-auto" aria-label="Main">
            <NavLink to="/" end className={navClass}>
              <Home className="h-4 w-4" /> Customers
            </NavLink>
            {isAdmin && (
              <NavLink to="/users" className={navClass}>
                <Users className="h-4 w-4" /> Users
              </NavLink>
            )}
          </nav>

          <div className="flex items-center gap-3">
            <div className="text-right leading-tight">
              <p className="text-sm font-semibold">{user?.full_name}</p>
              <p className="font-mono text-[10px] uppercase tracking-[0.15em] text-navy-500">{user?.role}</p>
            </div>
            <button onClick={onLogout} className="btn-secondary">
              <LogOut className="h-4 w-4" /> Logout
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 print:max-w-none print:p-0">
        <Outlet />
      </main>
    </div>
  );
}
