/**
 * tva-context.tsx
 * Contexte React global pour la TVA.
 * La TVA est lue UNE SEULE FOIS depuis le backend au démarrage,
 * puis partagée à tous les composants via ce contexte.
 * Quand l'admin modifie la TVA dans Paramètres, le contexte est invalidé.
 */
import { createContext, useContext, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, USE_MOCKS } from "./api";

interface TvaCtx {
  tva: number;           // ex: 19.25
  tvaFactor: number;     // ex: 0.1925
  isLoading: boolean;
  reload: () => void;
}

const DEFAULT_TVA = 19.25;
const Ctx = createContext<TvaCtx>({
  tva: DEFAULT_TVA,
  tvaFactor: DEFAULT_TVA / 100,
  isLoading: false,
  reload: () => {},
});

export function TvaProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ["tva-global"],
    queryFn: () => api.get<{ tva: number }>("/parametres/tva/"),
    staleTime: 5 * 60_000,     // 5 min — évite les requêtes répétées
    enabled: !USE_MOCKS,
    retry: false,               // Si le backend est absent, utiliser la valeur par défaut
  });

  const tva = USE_MOCKS ? DEFAULT_TVA : (data?.tva ?? DEFAULT_TVA);

  const value: TvaCtx = {
    tva,
    tvaFactor: tva / 100,
    isLoading,
    reload: () => qc.invalidateQueries({ queryKey: ["tva-global"] }),
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useTvaGlobal() {
  return useContext(Ctx);
}

/**
 * Calcule le TTC depuis un HT avec la TVA globale.
 */
export function calcTTC(ht: number, tvaFactor: number): number {
  return Math.round(ht * (1 + tvaFactor));
}

/**
 * Calcule la TVA depuis un HT.
 */
export function calcTVA(ht: number, tvaFactor: number): number {
  return Math.round(ht * tvaFactor);
}
