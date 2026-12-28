import axios from "axios";
import type {
  Call, CallInput, Customer, CustomerImage, CustomerInput, CustomerQuery, Me, Paginated, User, UserInput, Visit, VisitInput,
} from "../types";

export const http = axios.create({
  baseURL: "/api",
  withCredentials: true,
  xsrfCookieName: "csrftoken",
  xsrfHeaderName: "X-CSRFToken",
  headers: { Accept: "application/json" },
});

function clean(params: object): Record<string, string | number> {
  const out: Record<string, string | number> = {};
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") out[key] = value as string | number;
  }
  return out;
}

export const authApi = {
  csrf: () => http.get("/auth/csrf/"),
  login: (username: string, password: string) =>
    http.post<Me>("/auth/login/", { username, password }).then((r) => r.data),
  logout: () => http.post("/auth/logout/"),
  me: () => http.get<Me>("/auth/me/").then((r) => r.data),
};

export type BulkImportRow = {
  row_number: number;
  data: {
    business_name: string | null;
    contact_person: string | null;
    phone_number: string | null;
    city: string | null;
    state: string | null;
  };
  valid: boolean;
  errors: Record<string, unknown>;
};

export type BulkImportPreview = {
  total: number;
  valid_count: number;
  invalid_count: number;
  rows: BulkImportRow[];
};

export const customersApi = {
  list: (params: CustomerQuery) =>
    http.get<Paginated<Customer>>("/customers/", { params: clean(params) }).then((r) => r.data),
  ids: (params: CustomerQuery) =>
    http.get<{ count: number; ids: number[] }>("/customers/ids/", { params: clean(params) }).then((r) => r.data),
  get: (id: number | string) => http.get<Customer>(`/customers/${id}/`).then((r) => r.data),
  create: (data: CustomerInput) => http.post<Customer>("/customers/", data).then((r) => r.data),
  update: (id: number | string, data: Partial<CustomerInput>) =>
    http.patch<Customer>(`/customers/${id}/`, data).then((r) => r.data),
  remove: (id: number | string) => http.delete(`/customers/${id}/`),
  visits: (id: number | string) => http.get<Visit[]>(`/customers/${id}/visits/`).then((r) => r.data),
  addVisit: (id: number | string, data: VisitInput) =>
    http.post<Visit>(`/customers/${id}/visits/`, data).then((r) => r.data),
  calls: (id: number | string) => http.get<Call[]>(`/customers/${id}/calls/`).then((r) => r.data),
  addCall: (id: number | string, data: CallInput) =>
    http.post<Call>(`/customers/${id}/calls/`, data).then((r) => r.data),
  uploadImages: (id: number | string, files: File[]) => {
    const body = new FormData();
    files.forEach((file) => body.append("images", file));
    return http.post<CustomerImage[]>(`/customers/${id}/images/`, body).then((r) => r.data);
  },
  deleteImage: (id: number | string, imageId: number) =>
    http.delete(`/customers/${id}/images/${imageId}/`),

  previewBulkImport: (file: File) => {
    const body = new FormData();
    body.append("file", file);
    return http.post<BulkImportPreview>("/customers/bulk-import-preview/", body).then((r) => r.data);
  },
  confirmBulkImport: (rows: BulkImportRow[]) =>
    http.post<{ created_count: number }>("/customers/bulk-import-confirm/", { rows }).then((r) => r.data),
  downloadBulkImportTemplate: async () => {
    const response = await http.get<Blob>("/customers/bulk-import-template/", { responseType: "blob" });
    const url = URL.createObjectURL(response.data);
    const link = document.createElement("a");
    link.href = url;
    link.download = "TileCRM_Customer_Import_Template.xlsx";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  },
};

export const visitsApi = {
  update: (id: number, data: Partial<VisitInput>) => http.patch<Visit>(`/visits/${id}/`, data).then((r) => r.data),
  remove: (id: number) => http.delete(`/visits/${id}/`),
};

export const callsApi = {
  update: (id: number, data: Partial<CallInput>) => http.patch<Call>(`/calls/${id}/`, data).then((r) => r.data),
  remove: (id: number) => http.delete(`/calls/${id}/`),
};

export const usersApi = {
  list: () => http.get<User[]>("/users/").then((r) => r.data),
  create: (data: UserInput) => http.post<User>("/users/", data).then((r) => r.data),
  update: (id: number, data: Partial<UserInput>) => http.patch<User>(`/users/${id}/`, data).then((r) => r.data),
  remove: (id: number) => http.delete(`/users/${id}/`),
  resetPassword: (id: number, password: string) => http.post(`/users/${id}/reset-password/`, { password }),
  reorder: (ids: number[]) => http.post<User[]>("/users/reorder/", { ids }).then((r) => r.data),
};

function filenameFrom(disposition: string | undefined): string {
  const match = disposition?.match(/filename="?([^";]+)"?/i);
  return match ? match[1] : "TileCRM_Customers.xlsx";
}

export const exportApi = {
  async customersXlsx(ids: number[]): Promise<void> {
    try {
      const res = await http.post<Blob>("/customers/export-xlsx/", { ids }, { responseType: "blob" });
      const url = URL.createObjectURL(res.data);
      const link = document.createElement("a");
      link.href = url;
      link.download = filenameFrom(res.headers["content-disposition"] as string | undefined);
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.data instanceof Blob) {
        try {
          const parsed = JSON.parse(await err.response.data.text()) as { detail?: string };
          if (parsed.detail) throw new Error(parsed.detail);
        } catch (inner) {
          if (inner instanceof Error && !(inner instanceof SyntaxError)) throw inner;
        }
      }
      throw err;
    }
  },
};
// import axios from "axios";
// import type {
//   Customer,
//   CustomerInput,
//   CustomerQuery,
//   Me,
//   Paginated,
//   User,
//   UserInput,
//   Visit,
//   VisitInput,
// } from "../types";

// export const http = axios.create({
//   baseURL: "/api",
//   withCredentials: true,
//   xsrfCookieName: "csrftoken",
//   xsrfHeaderName: "X-CSRFToken",
//   headers: { Accept: "application/json" },
// });

// /** Drop empty params so the query string stays clean. */
// function clean(params: object): Record<string, string | number> {
//   const out: Record<string, string | number> = {};
//   for (const [key, value] of Object.entries(params)) {
//     if (value !== undefined && value !== null && value !== "") out[key] = value as string | number;
//   }
//   return out;
// }

// export const authApi = {
//   csrf: () => http.get("/auth/csrf/"),
//   login: (username: string, password: string) =>
//     http.post<Me>("/auth/login/", { username, password }).then((r) => r.data),
//   logout: () => http.post("/auth/logout/"),
//   me: () => http.get<Me>("/auth/me/").then((r) => r.data),
// };

// export const customersApi = {
//   list: (params: CustomerQuery) =>
//     http.get<Paginated<Customer>>("/customers/", { params: clean(params) }).then((r) => r.data),
//   ids: (params: CustomerQuery) =>
//     http
//       .get<{ count: number; ids: number[] }>("/customers/ids/", { params: clean(params) })
//       .then((r) => r.data),
//   get: (id: number | string) => http.get<Customer>(`/customers/${id}/`).then((r) => r.data),
//   create: (data: CustomerInput) => http.post<Customer>("/customers/", data).then((r) => r.data),
//   update: (id: number | string, data: Partial<CustomerInput>) =>
//     http.patch<Customer>(`/customers/${id}/`, data).then((r) => r.data),
//   remove: (id: number | string) => http.delete(`/customers/${id}/`),
//   visits: (id: number | string) => http.get<Visit[]>(`/customers/${id}/visits/`).then((r) => r.data),
//   addVisit: (id: number | string, data: VisitInput) =>
//     http.post<Visit>(`/customers/${id}/visits/`, data).then((r) => r.data),
// };

// export const visitsApi = {
//   update: (id: number, data: Partial<VisitInput>) =>
//     http.patch<Visit>(`/visits/${id}/`, data).then((r) => r.data),
//   remove: (id: number) => http.delete(`/visits/${id}/`),
// };

// export const usersApi = {
//   list: () => http.get<User[]>("/users/").then((r) => r.data),
//   create: (data: UserInput) => http.post<User>("/users/", data).then((r) => r.data),
//   update: (id: number, data: Partial<UserInput>) =>
//     http.patch<User>(`/users/${id}/`, data).then((r) => r.data),
//   remove: (id: number) => http.delete(`/users/${id}/`),
//   resetPassword: (id: number, password: string) =>
//     http.post(`/users/${id}/reset-password/`, { password }),
//   reorder: (ids: number[]) => http.post<User[]>("/users/reorder/", { ids }).then((r) => r.data),
// };

// function filenameFrom(disposition: string | undefined): string {
//   const match = disposition?.match(/filename="?([^";]+)"?/i);
//   return match ? match[1] : "TileCRM_Customers.xlsx";
// }

// export const exportApi = {
//   /** Asks the backend for a real .xlsx and triggers a browser download. */
//   async customersXlsx(ids: number[]): Promise<void> {
//     try {
//       const res = await http.post<Blob>("/customers/export-xlsx/", { ids }, { responseType: "blob" });
//       const url = URL.createObjectURL(res.data);
//       const link = document.createElement("a");
//       link.href = url;
//       link.download = filenameFrom(res.headers["content-disposition"] as string | undefined);
//       document.body.appendChild(link);
//       link.click();
//       link.remove();
//       URL.revokeObjectURL(url);
//     } catch (err) {
//       // Error bodies arrive as a Blob because of responseType: "blob".
//       if (axios.isAxiosError(err) && err.response?.data instanceof Blob) {
//         try {
//           const parsed = JSON.parse(await err.response.data.text()) as { detail?: string };
//           if (parsed.detail) throw new Error(parsed.detail);
//         } catch (inner) {
//           if (inner instanceof Error && !(inner instanceof SyntaxError)) throw inner;
//         }
//       }
//       throw err;
//     }
//   },
// };
