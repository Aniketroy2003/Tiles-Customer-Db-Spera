import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import ProtectedRoute from "./ProtectedRoute";
import AdminRoute from "./AdminRoute";

const auth = vi.hoisted(() => ({ value: { user: null as unknown, loading: false, isAdmin: false } }));
vi.mock("../hooks/useAuth", () => ({ useAuth: () => auth.value }));

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/login" element={<p>login page</p>} />
        <Route element={<ProtectedRoute />}>
          <Route path="/" element={<p>home</p>} />
          <Route element={<AdminRoute />}>
            <Route path="/users" element={<p>users page</p>} />
          </Route>
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}

describe("route guards", () => {
  it("redirects anonymous visitors to /login", () => {
    auth.value = { user: null, loading: false, isAdmin: false };
    renderAt("/");
    expect(screen.getByText("login page")).toBeInTheDocument();
  });

  it("lets a marketer in but keeps them out of /users", () => {
    auth.value = { user: { role: "MARKETER" }, loading: false, isAdmin: false };
    renderAt("/users");
    expect(screen.getByText("home")).toBeInTheDocument();
    expect(screen.queryByText("users page")).not.toBeInTheDocument();
  });

  it("lets an admin open /users", () => {
    auth.value = { user: { role: "ADMIN" }, loading: false, isAdmin: true };
    renderAt("/users");
    expect(screen.getByText("users page")).toBeInTheDocument();
  });
});
