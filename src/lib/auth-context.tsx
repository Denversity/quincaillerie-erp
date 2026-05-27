import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { Agence, Role, Utilisateur } from "./types";
import { DEFAULT_ROLE_MATRIX, type Permission } from "./permissions";
import { USE_MOCKS, apiLogin, apiLogout } from "./api";

const MOCK_AGENCE: Agence = { id: "ag-1", code: "DLA-01", nom: "Quincaillerie Centrale – Douala", ville: "Douala" };

const MOCK_USERS = [
  { login: "admin",       password: "admin123", user: { id: "u-1", nom: "Awono Jean-Claude",  login: "admin",       role: "administrateur" as Role, agence_id: "ag-1", actif: true } },
  { login: "responsable", password: "resp123",  user: { id: "u-2", nom: "Ngono Jean",          login: "responsable", role: "responsable"    as Role, agence_id: "ag-1", actif: true } },
  { login: "vendeur1",    password: "vend123",  user: { id: "u-3", nom: "Mbarga Eric",         login: "vendeur1",    role: "vendeur"        as Role, agence_id: "ag-1", actif: true } },
  { login: "magasinier",  password: "maga123",  user: { id: "u-4", nom: "Atangana Paul",       login: "magasinier",  role: "magasinier"     as Role, agence_id: "ag-1", actif: true } },
  { login: "livreur",     password: "livr123",  user: { id: "u-5", nom: "Bello Hamidou",       login: "livreur",     role: "livreur"        as Role, agence_id: "ag-1", actif: true } },
];

interface AuthCtx {
  user: Utilisateur | null;
  agence: Agence | null;
  agences: Agence[];
  setAgence: (id: string) => void;
  login: (login: string, password: string) => Promise<void>;
  logout: () => void;
  matrix: Record<Role, Permission[]>;
  setMatrix: (m: Record<Role, Permission[]>) => void;
  setSessionRole: (r: Role) => void;
  can: (p: Permission) => boolean;
}

const Ctx = createContext<AuthCtx | null>(null);
const LS_MATRIX = "pgi.matrix";

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();

  const [user, setUser] = useState<Utilisateur | null>(() => {
    try { const r = localStorage.getItem("pgi.session"); return r ? JSON.parse(r) : null; }
    catch { return null; }
  });

  const [agence, setAgenceState] = useState<Agence | null>(() => {
    if (USE_MOCKS) return MOCK_AGENCE;
    try { const r = localStorage.getItem("pgi.agence_obj"); return r ? JSON.parse(r) : null; }
    catch { return null; }
  });

  const [matrix, setMatrixState] = useState<Record<Role, Permission[]>>(() => {
    try { const r = localStorage.getItem(LS_MATRIX); return r ? JSON.parse(r) : DEFAULT_ROLE_MATRIX; }
    catch { return DEFAULT_ROLE_MATRIX; }
  });

  const value = useMemo<AuthCtx>(() => ({
    user, agence,
    agences: agence ? [agence] : USE_MOCKS ? [MOCK_AGENCE] : [],
    matrix,
    setMatrix: (m) => { setMatrixState(m); localStorage.setItem(LS_MATRIX, JSON.stringify(m)); },
    setSessionRole: (r) => {
      if (!user) return;
      const u = { ...user, role: r };
      setUser(u);
      localStorage.setItem("pgi.session", JSON.stringify(u));
    },
    can: (p) => {
      if (!user) return false;
      return (matrix[user.role as Role] ?? []).includes(p);
    },
    setAgence: () => {},

    login: async (loginVal, password) => {
      if (USE_MOCKS) {
        await new Promise((r) => setTimeout(r, 280));
        const found = MOCK_USERS.find((u) => u.login === loginVal && u.password === password);
        if (!found) throw new Error("Identifiants invalides.");
        setUser(found.user);
        setAgenceState(MOCK_AGENCE);
        localStorage.setItem("pgi.session", JSON.stringify(found.user));
        return;
      }
      // Mode Django réel
      const me = await apiLogin(loginVal, password);
      const u: Utilisateur = {
        id: me.id, login: me.login, nom: me.nom,
        role: me.role as Role, agence_id: me.agence, actif: true,
      };
      // Construire l'objet agence depuis les infos du /me/
      const ag: Agence = {
        id: me.agence,
        code: me.agence_code ?? "—",
        nom: me.agence_nom ?? "Agence",
        ville: "",
      };
      setUser(u);
      setAgenceState(ag);
      localStorage.setItem("pgi.session", JSON.stringify(u));
      localStorage.setItem("pgi.agence_obj", JSON.stringify(ag));
      qc.invalidateQueries();
    },

    logout: async () => {
      if (!USE_MOCKS) await apiLogout();
      setUser(null);
      setAgenceState(USE_MOCKS ? MOCK_AGENCE : null);
      localStorage.removeItem("pgi.session");
      localStorage.removeItem("pgi.agence_obj");
      qc.clear();
      window.location.href = "/login";
    },
  }), [user, agence, matrix, qc]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAuth doit être dans <AuthProvider>");
  return v;
}
export function useCan(p: Permission) { return useAuth().can(p); }
