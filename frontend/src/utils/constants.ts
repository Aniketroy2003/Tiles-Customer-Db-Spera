import type { Verdict } from "../types";

export const MAX_VISITS = 100;
export const MAX_CALLS = 100;
export const MAX_CUSTOMER_IMAGES = 5;
export const MAX_IMAGE_SIZE_MB = 1;
export const PAGE_SIZE = 12;

export const INDIAN_STATES = [
  "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh", "Goa",
  "Gujarat", "Haryana", "Himachal Pradesh", "Jharkhand", "Karnataka", "Kerala",
  "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram", "Nagaland",
  "Odisha", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura",
  "Uttar Pradesh", "Uttarakhand", "West Bengal",
  "Andaman and Nicobar Islands", "Chandigarh",
  "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Jammu and Kashmir",
  "Ladakh", "Lakshadweep", "Puducherry",
];

export const COUNTRY_CODES = ["+91", "+1", "+44", "+971", "+966", "+65", "+61", "+49", "+86", "+27"];

export const VERDICT_LABELS: Record<Verdict, string> = {
  INTERESTED: "Interested",
  NOT_INTERESTED: "Not Interested",
};

export const CUSTOMER_STATUS_LABELS = {
  active: "Current",
  former: "Former",
  none: "Guest",
} as const;