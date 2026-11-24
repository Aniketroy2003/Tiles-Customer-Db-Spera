import axios from "axios";

type ErrorData = Record<string, unknown>;

function asText(value: unknown): string {
  if (Array.isArray(value)) return value.map(String).join(" ");
  if (typeof value === "string") return value;
  if (value && typeof value === "object") return Object.values(value as ErrorData).map(asText).join(" ");
  return String(value);
}

/** Per-field messages from a DRF 400 response, keyed by field name. */
export function getFieldErrors(err: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as unknown;
    if (data && typeof data === "object" && !Array.isArray(data)) {
      for (const [key, value] of Object.entries(data as ErrorData)) {
        if (key === "detail") continue;
        out[key] = asText(value);
      }
    }
  }
  return out;
}

/** One human-readable message for any error. */
export function getErrorMessage(err: unknown, fallback = "Something went wrong. Please try again."): string {
  if (axios.isAxiosError(err)) {
    if (!err.response) return "Cannot reach the server. Check that the backend is running.";
    const data = err.response.data as unknown;
    if (data && typeof data === "object" && !Array.isArray(data)) {
      const record = data as ErrorData;
      if (typeof record.detail === "string") return record.detail;
      const joined = Object.entries(record)
        .map(([key, value]) => (key === "non_field_errors" ? asText(value) : `${key}: ${asText(value)}`))
        .join(" ");
      if (joined) return joined;
    }
    if (err.response.status === 403) return "You do not have permission to do that.";
    if (err.response.status === 404) return "That record no longer exists.";
    return fallback;
  }
  if (err instanceof Error) return err.message;
  return fallback;
}
