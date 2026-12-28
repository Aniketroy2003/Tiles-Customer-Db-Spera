export type Role = "ADMIN" | "MARKETER";
export type Verdict = "INTERESTED" | "NOT_INTERESTED";

export type CustomerStatus = "active" | "former" | "none";
export interface Me {
  id: number;
  username: string;
  first_name: string;
  last_name: string;
  full_name: string;
  email: string;
  role: Role;
  position: string;
}

export interface User extends Me {
  is_active: boolean;
  display_order: number;
}

export interface UserInput {
  username: string;
  first_name: string;
  last_name: string;
  email: string;
  role: Role;
  position: string;
  is_active: boolean;
  password?: string;
}

export interface CustomerImage {
  id: number;
  image: string;
  url: string;
  uploaded_by: number | null;
  uploaded_by_name: string;
  created_at: string;
}

export interface Customer {
  id: number;
  business_name: string;
  gst_number: string;
  city: string;
  state: string;
  contact_person: string;
  salesperson: string;
  country_code: string;
  phone_number: string;
  remark: string;
  customer_status_display: string;
  customer_status: string;
  visit_count: number;
  max_visits: number;
  latest_visit_date: string | null;
  latest_visit_time: string | null;
  latest_visit_verdict: Verdict | "";
  latest_visit_remark: string;
  call_count: number;
  max_calls: number;
  latest_call_date: string | null;
  latest_call_time: string | null;
  latest_call_verdict: Verdict | "";
  latest_call_remark: string;
  images: CustomerImage[];
  max_images: number;
  created_by: number | null;
  created_by_name: string;
  created_at: string;
  updated_at: string;
}

export interface CustomerInput {
  business_name: string;
  gst_number: string;
  city: string;
  state: string;
  contact_person: string;
  salesperson: string;
  country_code: string;
  phone_number: string;
  remark: string;
  customer_status: string;
}

export interface Visit {
  id: number;
  customer: number;
  visit_number: number;
  visit_date: string;
  visit_time: string;
  verdict: Verdict;
  remark: string;
  created_by: number | null;
  created_by_name: string;
  created_at: string;
}

export interface VisitInput {
  visit_date: string;
  visit_time: string;
  verdict: Verdict | "";
  remark: string;
}

export interface Call {
  id: number;
  customer: number;
  call_number: number;
  call_date: string;
  call_time: string;
  verdict: Verdict;
  remark: string;
  created_by: number | null;
  created_by_name: string;
  created_at: string;
}

export interface CallInput {
  call_date: string;
  call_time: string;
  verdict: Verdict | "";
  remark: string;
}

export interface Paginated<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export interface CustomerQuery {
  page?: number;
  page_size?: number;
  search?: string;
  state?: string;
  verdict?: string;
  customer_status?: string;
  ordering?: string;
}
