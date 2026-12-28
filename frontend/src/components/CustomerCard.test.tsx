import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import type { Customer } from "../types";
import CustomerCard from "./CustomerCard";

const customer: Customer = {
  id: 7, business_name: "Shree Ceramics", gst_number: "24ABCDE1234F1Z5", city: "Morbi", state: "Gujarat",
  contact_person: "Ramesh Patel", salesperson: "", country_code: "+91", phone_number: "9876543210", remark: "",
  customer_status: "none", customer_status_display: "Not a Customer",
  visit_count: 2, max_visits: 100, latest_visit_date: "2026-11-22", latest_visit_time: "10:00:00",
  latest_visit_verdict: "INTERESTED", latest_visit_remark: "",
  call_count: 1, max_calls: 100, latest_call_date: "2026-11-23", latest_call_time: "11:00:00",
  latest_call_verdict: "NOT_INTERESTED", latest_call_remark: "",
  images: [], max_images: 5,
  created_by: 1, created_by_name: "Admin",
  created_at: "2026-11-01T10:00:00Z", updated_at: "2026-11-01T10:00:00Z",
};

describe("CustomerCard", () => {
  it("shows details, counter and latest verdict", () => {
    render(
      <MemoryRouter>
        <CustomerCard customer={customer} selected={false} onToggleSelect={() => {}} onOpenVisits={() => {}} onOpenCalls={() => {}} />
      </MemoryRouter>,
    );
    expect(screen.getByText("Shree Ceramics")).toBeInTheDocument();
    expect(screen.getByText(/2 visits/)).toBeInTheDocument();
    expect(screen.getByText(/1 call/)).toBeInTheDocument();
    expect(screen.getByText("Interested")).toBeInTheDocument();
    expect(screen.getByText("Not Interested")).toBeInTheDocument();
    expect(screen.getByText(/Morbi, Gujarat/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /open/i })).toHaveAttribute("href", "/customers/7");
  });

  it("opens visit history, call history, and toggles selection", async () => {
    const onOpenVisits = vi.fn();
    const onOpenCalls = vi.fn();
    const onToggle = vi.fn();
    render(
      <MemoryRouter>
        <CustomerCard customer={customer} selected={false} onToggleSelect={onToggle} onOpenVisits={onOpenVisits} onOpenCalls={onOpenCalls} />
      </MemoryRouter>,
    );
    await userEvent.click(screen.getByRole("button", { name: /visit history/i }));
    expect(onOpenVisits).toHaveBeenCalledWith(customer);
    await userEvent.click(screen.getByRole("button", { name: /call history/i }));
    expect(onOpenCalls).toHaveBeenCalledWith(customer);
    await userEvent.click(screen.getByRole("checkbox", { name: /select shree ceramics/i }));
    expect(onToggle).toHaveBeenCalledWith(7);
  });
});
