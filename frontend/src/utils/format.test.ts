import { describe, expect, it } from "vitest";
import { formatDate, formatTime, todayISO } from "./format";

describe("format helpers", () => {
  it("formats ISO dates without shifting the day", () => {
    expect(formatDate("2026-11-22")).toBe("22 Nov 2026");
    expect(formatDate(null)).toBe("—");
  });
  it("formats 24h times", () => {
    expect(formatTime("14:05:00")).toBe("02:05 PM");
    expect(formatTime("00:30:00")).toBe("12:30 AM");
  });
  it("returns today's date as YYYY-MM-DD", () => {
    expect(todayISO()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
