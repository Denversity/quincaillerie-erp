/**
 * Couche API — wrapper fetch isomorphe.
 *
 * En production, pointer VITE_API_URL vers ton backend Django REST.
 * Tant que VITE_USE_MOCKS=true (par défaut en dev), les écrans consomment
 * `src/lib/mock-data.ts`. Bascule sur false dès que les endpoints Django
 * `/api/v1/...` sont prêts.
 */

const BASE = import.meta.env.VITE_API_URL ?? "/api/v1";
export const USE_MOCKS =
  (import.meta.env.VITE_USE_MOCKS ?? "true") !== "false";

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function request<T>(
  path: string,
  init?: RequestInit & { token?: string },
): Promise<T> {
  const headers = new Headers(init?.headers);
  headers.set("Content-Type", "application/json");
  if (init?.token) headers.set("Authorization", `Bearer ${init.token}`);

  const res = await fetch(`${BASE}${path}`, { ...init, headers });
  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    throw new ApiError(res.status, text || res.statusText);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export const api = {
  get: <T>(p: string, token?: string) => request<T>(p, { method: "GET", token }),
  post: <T>(p: string, body: unknown, token?: string) =>
    request<T>(p, { method: "POST", body: JSON.stringify(body), token }),
  patch: <T>(p: string, body: unknown, token?: string) =>
    request<T>(p, { method: "PATCH", body: JSON.stringify(body), token }),
  del: <T>(p: string, token?: string) =>
    request<T>(p, { method: "DELETE", token }),
};