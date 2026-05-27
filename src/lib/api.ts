/**
 * api.ts — Couche d'accès aux données
 *
 * VITE_USE_MOCKS=true  → store.ts (données en mémoire, zéro backend)
 * VITE_USE_MOCKS=false → Django REST sur VITE_API_URL
 */

export const BASE_URL = (import.meta.env.VITE_API_URL ?? "http://localhost:8000/api/v1") as string;
export const USE_MOCKS = (import.meta.env.VITE_USE_MOCKS ?? "true") !== "false";

// ─── Erreur API ───────────────────────────────────────────────────────────────
export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

// ─── Tokens JWT ───────────────────────────────────────────────────────────────
export const tokenStore = {
  get:        () => localStorage.getItem("pgi.access"),
  set:        (t: string) => localStorage.setItem("pgi.access", t),
  getRefresh: () => localStorage.getItem("pgi.refresh"),
  setRefresh: (t: string) => localStorage.setItem("pgi.refresh", t),
  clear:      () => {
    localStorage.removeItem("pgi.access");
    localStorage.removeItem("pgi.refresh");
  },
};

// ─── Refresh silencieux ───────────────────────────────────────────────────────
let _refreshing: Promise<string> | null = null;

async function refreshToken(): Promise<string> {
  if (_refreshing) return _refreshing;
  _refreshing = (async () => {
    const refresh = tokenStore.getRefresh();
    if (!refresh) throw new ApiError(401, "Session expirée");
    const res = await fetch(`${BASE_URL}/auth/refresh/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh }),
    });
    if (!res.ok) {
      tokenStore.clear();
      throw new ApiError(401, "Session expirée");
    }
    const { access } = await res.json();
    tokenStore.set(access);
    return access as string;
  })();
  _refreshing.finally(() => { _refreshing = null; });
  return _refreshing;
}

// ─── Fetch générique ──────────────────────────────────────────────────────────
export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("Content-Type", "application/json");
  const tok = tokenStore.get();
  if (tok) headers.set("Authorization", `Bearer ${tok}`);

  let res = await fetch(`${BASE_URL}${path}`, { ...init, headers });

  if (res.status === 401) {
    try {
      const newTok = await refreshToken();
      headers.set("Authorization", `Bearer ${newTok}`);
      res = await fetch(`${BASE_URL}${path}`, { ...init, headers });
    } catch {
      tokenStore.clear();
      localStorage.removeItem("pgi.session");
      window.location.href = "/login";
      throw new ApiError(401, "Session expirée");
    }
  }

  if (!res.ok) {
    let msg = res.statusText;
    try {
      const j = await res.json();
      msg = j.detail ?? j.non_field_errors?.[0] ?? JSON.stringify(j);
    } catch {}
    throw new ApiError(res.status, msg);
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export const api = {
  get:    <T>(p: string)               => apiFetch<T>(p, { method: "GET" }),
  post:   <T>(p: string, body: unknown) => apiFetch<T>(p, { method: "POST",  body: JSON.stringify(body) }),
  patch:  <T>(p: string, body: unknown) => apiFetch<T>(p, { method: "PATCH", body: JSON.stringify(body) }),
  delete: <T = void>(p: string)        => apiFetch<T>(p, { method: "DELETE" }),
  put:   <T>(p: string, body: unknown) => apiFetch<T>(p, { method: "PUT",   body: JSON.stringify(body) }),
  del:   <T>(p: string)               => apiFetch<T>(p, { method: "DELETE" }),
};

// ─── Auth ─────────────────────────────────────────────────────────────────────
export async function apiLogin(login: string, password: string) {
  // IMPORTANT : Django JWT personnalisé attend "login", pas "username"
  const res = await fetch(`${BASE_URL}/auth/login/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ login, password }),
  });

  if (!res.ok) {
    let msg = "Identifiants invalides";
    try {
      const j = await res.json();
      msg = j.detail ?? j.non_field_errors?.[0] ?? msg;
    } catch {}
    throw new ApiError(res.status, msg);
  }

  const { access, refresh } = await res.json();
  tokenStore.set(access);
  tokenStore.setRefresh(refresh);

  // Récupérer le profil complet
  return api.get<{
    id: string;
    login: string;
    nom: string;
    role: string;
    agence: string;
    agence_nom: string;
    agence_code: string;
  }>("/utilisateurs/me/");
}

export async function apiLogout() {
  const refresh = tokenStore.getRefresh();
  if (refresh) {
    await fetch(`${BASE_URL}/auth/logout/`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${tokenStore.get() ?? ""}`,
      },
      body: JSON.stringify({ refresh }),
    }).catch(() => {});
  }
  tokenStore.clear();
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
export interface Page<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export function qs(params: Record<string, string | number | boolean | undefined>) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== "") p.set(k, String(v));
  }
  const s = p.toString();
  return s ? `?${s}` : "";
}
