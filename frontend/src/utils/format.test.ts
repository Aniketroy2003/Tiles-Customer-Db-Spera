import { describe, expect, it } from "vitest";
import { formatDate, formatPrintDate, formatShortDate, formatTime, todayISO } from "./format";

describe("format helpers", () => {
  it("formats ISO dates without shifting the day", () => {
    expect(formatDate("2026-11-22")).toBe("22 Nov 2026");
    expect(formatDate(null)).toBe("—");
  });
  it("formats 24h times", () => {
    expect(formatTime("14:05:00")).toBe("02:05 PM");
    expect(formatTime("00:30:00")).toBe("12:30 AM");
  });
  it("formats printable dates as dd/mm/yy", () => {
    expect(formatShortDate("2026-11-22")).toBe("22/11/26");
    expect(formatShortDate(null)).toBe("—");
    expect(formatPrintDate(new Date(2026, 11, 29))).toBe("29/12/26");
  });
  it("returns today's date as YYYY-MM-DD", () => {
    expect(todayISO()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
