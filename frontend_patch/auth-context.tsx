import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { mockAgences, mockUtilisateur } from "./mock-data";
import type { Agence, Role, Utilisateur } from "./types";
import {
  DEFAULT_ROLE_MATRIX,
  type Permission,
} from "./permissions";

interface AuthCtx {
  user: Utilisateur | null;
  agence: Agence | null;
  agences: Agence[];
  setAgence: (id: string) => void;
  login: (login: string, password: string) => Promise<void>;
  logout: () => void;
  // RBAC
  matrix: Record<Role, Permission[]>;
  setMatrix: (m: Record<Role, Permission[]>) => void;
  setSessionRole: (r: Role) => void;
  can: (p: Permission) => boolean;
}

const Ctx = createContext<AuthCtx | null>(null);
const LS_MATRIX = "pgi.matrix";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Utilisateur | null>(() => {
    if (typeof window === "undefined") return null;
    const raw = localStorage.getItem("pgi.session");
    if (!raw) return null;
    try {
      const role = (localStorage.getItem("pgi.role") as Role) || "administrateur";
      return { ...mockUtilisateur, role };
    } catch {
      return mockUtilisateur;
    }
  });
  const [agenceId, setAgenceId] = useState<string>(
    () => (typeof window !== "undefined" && localStorage.getItem("pgi.agence")) || "ag-1",
  );
  const [matrix, setMatrixState] = useState<Record<Role, Permission[]>>(() => {
    if (typeof window === "undefined") return DEFAULT_ROLE_MATRIX;
    try {
      const raw = localStorage.getItem(LS_MATRIX);
      return raw ? (JSON.parse(raw) as Record<Role, Permission[]>) : DEFAULT_ROLE_MATRIX;
    } catch {
      return DEFAULT_ROLE_MATRIX;
    }
  });

  const agence = mockAgences.find((a) => a.id === agenceId) ?? mockAgences[0];

  const value = useMemo<AuthCtx>(
    () => ({
      user,
      agence,
      agences: mockAgences,
      matrix,
      setMatrix: (m) => {
        setMatrixState(m);
        if (typeof window !== "undefined") localStorage.setItem(LS_MATRIX, JSON.stringify(m));
      },
      setSessionRole: (r) => {
        if (!user) return;
        setUser({ ...user, role: r });
        if (typeof window !== "undefined") localStorage.setItem("pgi.role", r);
      },
      can: (p) => {
        if (!user) return false;
        return (matrix[user.role] ?? []).includes(p);
      },
      setAgence: (id) => {
        setAgenceId(id);
        if (typeof window !== "undefined") localStorage.setItem("pgi.agence", id);
      },
      login: async (login, password) => {
        await new Promise((r) => setTimeout(r, 350));
        if (login === "admin" && password === "admin123") {
          const role = (typeof window !== "undefined"
            ? (localStorage.getItem("pgi.role") as Role)
            : null) || "administrateur";
          setUser({ ...mockUtilisateur, role });
          localStorage.setItem("pgi.session", "1");
        } else {
          throw new Error("Identifiants invalides.");
        }
      },
      logout: () => {
        setUser(null);
        localStorage.removeItem("pgi.session");
      },
    }),
    [user, agence, matrix],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAuth doit être utilisé dans <AuthProvider>");
  return v;
}

export function useCan(p: Permission) {
  return useAuth().can(p);
}
