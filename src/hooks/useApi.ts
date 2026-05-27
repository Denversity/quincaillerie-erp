/**
 * hooks/useApi.ts — Hooks React Query pour tous les endpoints Django
 *
 * En mode mock  : lit/écrit dans store.ts (mémoire)
 * En mode réel  : appels HTTP vers Django REST
 *
 * Usage :
 *   const { data: produits, isLoading } = useProduits({ agence: "ag-1" });
 *   const mutation = useCreateProduit();
 *   mutation.mutate({ nom: "...", ... });
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, qs, USE_MOCKS, type Page } from "@/lib/api";
import type {
  Produit, Client, Facture, Fournisseur, CommandeAchat,
  Reception, MouvementStock, SessionCaisse, MouvementCaisse,
  Reglement, Inventaire, TransfertStock, Agence, Utilisateur,
} from "@/lib/types";

// ── Import du store mock ──────────────────────────────────────────────────────
import {
  useProduits as useProduitsMock,
  useClients as useClientsMock,
  useFactures as useFacturesMock,
  useFournisseurs as useFournisseursMock,
  useAchats as useAchatsMock,
  useReceptions as useReceptionsMock,
  useMouvementsStock as useMouvementsStockMock,
  useSessions as useSessionsMock,
  useMouvements as useMouvementsMock,
  useReglements as useReglementsMock,
  ajusterStock as ajusterStockMock,
  validerFacture as validerFactureMock,
  receptionnerCommande as receptionnerCommandeMock,
} from "@/lib/store";

// ─── Types retour unifié ──────────────────────────────────────────────────────
type QueryResult<T> = { data: T[]; isLoading: boolean; error: Error | null; refetch: () => void };
type MutResult<TData, TVar> = { mutate: (v: TVar) => void; mutateAsync: (v: TVar) => Promise<TData>; isPending: boolean; error: Error | null };

// ─── Helper : unwrap pagination Django ───────────────────────────────────────
function unwrap<T>(d: Page<T> | T[]): T[] {
  if (Array.isArray(d)) return d;
  return d.results;
}

// ═══════════════════════════════════════════════════════════════════════════════
// AGENCES
// ═══════════════════════════════════════════════════════════════════════════════
export function useAgences() {
  const q = useQuery({ queryKey: ["agences"], queryFn: () => api.get<Page<Agence> | Agence[]>("/agences/").then(unwrap), enabled: !USE_MOCKS });
  return USE_MOCKS ? { data: [] as Agence[], isLoading: false, error: null, refetch: () => {} } : { data: q.data ?? [], isLoading: q.isLoading, error: q.error as Error | null, refetch: q.refetch };
}

// ═══════════════════════════════════════════════════════════════════════════════
// UTILISATEURS
// ═══════════════════════════════════════════════════════════════════════════════
export function useUtilisateurs() {
  const q = useQuery({ queryKey: ["utilisateurs"], queryFn: () => api.get<Page<Utilisateur> | Utilisateur[]>("/utilisateurs/").then(unwrap), enabled: !USE_MOCKS });
  return USE_MOCKS ? { data: [] as Utilisateur[], isLoading: false, error: null, refetch: () => {} } : { data: q.data ?? [], isLoading: q.isLoading, error: q.error as Error | null, refetch: q.refetch };
}

export function useCreateUtilisateur(): MutResult<Utilisateur, Partial<Utilisateur> & { password: string }> {
  const qc = useQueryClient();
  const m = useMutation({ mutationFn: (d: any) => api.post<Utilisateur>("/utilisateurs/", d), onSuccess: () => qc.invalidateQueries({ queryKey: ["utilisateurs"] }) });
  return { mutate: m.mutate, mutateAsync: m.mutateAsync, isPending: m.isPending, error: m.error as Error | null };
}

export function useUpdateUtilisateur(): MutResult<Utilisateur, Partial<Utilisateur> & { id: string }> {
  const qc = useQueryClient();
  const m = useMutation({ mutationFn: ({ id, ...d }: any) => api.patch<Utilisateur>(`/utilisateurs/${id}/`, d), onSuccess: () => qc.invalidateQueries({ queryKey: ["utilisateurs"] }) });
  return { mutate: m.mutate, mutateAsync: m.mutateAsync, isPending: m.isPending, error: m.error as Error | null };
}

// ═══════════════════════════════════════════════════════════════════════════════
// PRODUITS
// ═══════════════════════════════════════════════════════════════════════════════
export function useProduits(filters: Record<string, any> = {}): QueryResult<Produit> {
  const [mock] = useProduitsMock();
  const q = useQuery({ queryKey: ["produits"], queryFn: () => api.get<Page<Produit> | Produit[]>("/produits/?ordering=code").then(unwrap), enabled: !USE_MOCKS });
  if (USE_MOCKS) {
    let d = mock;
    if (filters.agence) d = d.filter((p) => p.agence_id === filters.agence);
    return { data: d, isLoading: false, error: null, refetch: () => {} };
  }
  return { data: q.data ?? [], isLoading: q.isLoading, error: q.error as Error | null, refetch: q.refetch };
}

export function useCreateProduit(): MutResult<Produit, Omit<Produit, "id" | "code" | "stock_actuel">> {
  const qc = useQueryClient();
  const [, setMock] = useProduitsMock();
  if (USE_MOCKS) {
    return {
      mutate: (d) => setMock((prev) => [{ ...d, id: `p-${Date.now()}`, code: `ART-${String(prev.length + 1).padStart(4, "0")}`, stock_actuel: 0 } as Produit, ...prev]),
      mutateAsync: async (d) => { let r!: Produit; setMock((prev) => { r = { ...d, id: `p-${Date.now()}`, code: `ART-${String(prev.length + 1).padStart(4, "0")}`, stock_actuel: 0 } as Produit; return [r, ...prev]; }); return r; },
      isPending: false, error: null,
    };
  }
  const m = useMutation({ mutationFn: (d: any) => api.post<Produit>("/produits/", d), onSuccess: () => qc.invalidateQueries({ queryKey: ["produits"] }) });
  return { mutate: m.mutate, mutateAsync: m.mutateAsync, isPending: m.isPending, error: m.error as Error | null };
}

export function useUpdateProduit(): MutResult<Produit, Partial<Produit> & { id: string }> {
  const qc = useQueryClient();
  const [, setMock] = useProduitsMock();
  if (USE_MOCKS) {
    return {
      mutate: ({ id, ...d }) => setMock((prev) => prev.map((p) => p.id === id ? { ...p, ...d } : p)),
      mutateAsync: async ({ id, ...d }) => { let r!: Produit; setMock((prev) => { r = prev.find((p) => p.id === id)!; return prev.map((p) => p.id === id ? { ...p, ...d } : p); }); return r; },
      isPending: false, error: null,
    };
  }
  const m = useMutation({ mutationFn: ({ id, ...d }: any) => api.patch<Produit>(`/produits/${id}/`, d), onSuccess: () => qc.invalidateQueries({ queryKey: ["produits"] }) });
  return { mutate: m.mutate, mutateAsync: m.mutateAsync, isPending: m.isPending, error: m.error as Error | null };
}

// ═══════════════════════════════════════════════════════════════════════════════
// CLIENTS
// ═══════════════════════════════════════════════════════════════════════════════
export function useClients(filters: Record<string, any> = {}): QueryResult<Client> {
  const [mock] = useClientsMock();
  const q = useQuery({ queryKey: ["clients"], queryFn: () => api.get<Page<Client> | Client[]>("/clients/?ordering=nom").then(unwrap), enabled: !USE_MOCKS });
  if (USE_MOCKS) {
    let d = mock;
    if (filters.agence) d = d.filter((c) => c.agence_id === filters.agence);
    return { data: d, isLoading: false, error: null, refetch: () => {} };
  }
  return { data: q.data ?? [], isLoading: q.isLoading, error: q.error as Error | null, refetch: q.refetch };
}

export function useCreateClient(): MutResult<Client, Omit<Client, "id" | "code" | "solde_du" | "points_fidelite" | "niveau_fidelite">> {
  const qc = useQueryClient();
  const [, setMock] = useClientsMock();
  if (USE_MOCKS) {
    return {
      mutate: (d) => setMock((prev) => [{ ...d, id: `c-${Date.now()}`, code: `CLI-${String(prev.length + 1).padStart(4, "0")}`, solde_du: 0, points_fidelite: 0, niveau_fidelite: "Bronze" } as Client, ...prev]),
      mutateAsync: async (d) => { let r!: Client; setMock((prev) => { r = { ...d, id: `c-${Date.now()}`, code: `CLI-${String(prev.length + 1).padStart(4, "0")}`, solde_du: 0, points_fidelite: 0, niveau_fidelite: "Bronze" } as Client; return [r, ...prev]; }); return r; },
      isPending: false, error: null,
    };
  }
  const m = useMutation({ mutationFn: (d: any) => api.post<Client>("/clients/", d), onSuccess: () => qc.invalidateQueries({ queryKey: ["clients"] }) });
  return { mutate: m.mutate, mutateAsync: m.mutateAsync, isPending: m.isPending, error: m.error as Error | null };
}

export function useUpdateClient(): MutResult<Client, Partial<Client> & { id: string }> {
  const qc = useQueryClient();
  const [, setMock] = useClientsMock();
  if (USE_MOCKS) {
    return {
      mutate: ({ id, ...d }) => setMock((prev) => prev.map((c) => c.id === id ? { ...c, ...d } : c)),
      mutateAsync: async ({ id, ...d }) => { let r!: Client; setMock((prev) => { r = { ...prev.find((c) => c.id === id)!, ...d }; return prev.map((c) => c.id === id ? r : c); }); return r; },
      isPending: false, error: null,
    };
  }
  const m = useMutation({ mutationFn: ({ id, ...d }: any) => api.patch<Client>(`/clients/${id}/`, d), onSuccess: () => qc.invalidateQueries({ queryKey: ["clients"] }) });
  return { mutate: m.mutate, mutateAsync: m.mutateAsync, isPending: m.isPending, error: m.error as Error | null };
}

// ═══════════════════════════════════════════════════════════════════════════════
// FACTURES
// ═══════════════════════════════════════════════════════════════════════════════
export function useFactures(filters: Record<string, any> = {}): QueryResult<Facture> {
  const [mock] = useFacturesMock();
  const q = useQuery({ queryKey: ["factures"], queryFn: () => api.get<Page<Facture> | Facture[]>("/factures/?ordering=-date_facture").then(unwrap), enabled: !USE_MOCKS });
  if (USE_MOCKS) {
    let d = mock;
    if (filters.agence) d = d.filter((f) => f.agence_id === filters.agence);
    return { data: d, isLoading: false, error: null, refetch: () => {} };
  }
  return { data: q.data ?? [], isLoading: q.isLoading, error: q.error as Error | null, refetch: q.refetch };
}

export function useCreateFacture() {
  const qc = useQueryClient();
  const [, setMock] = useFacturesMock();
  if (USE_MOCKS) {
    return {
      mutate: (d: Facture) => setMock((prev) => [d, ...prev]),
      mutateAsync: async (d: Facture) => { setMock((prev) => [d, ...prev]); return d; },
      isPending: false, error: null,
    };
  }
  const m = useMutation({
    mutationFn: (d: any) => api.post<Facture>("/factures/", d),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["factures"] }); qc.invalidateQueries({ queryKey: ["produits"] }); qc.invalidateQueries({ queryKey: ["stock"] }); },
  });
  return { mutate: m.mutate, mutateAsync: m.mutateAsync, isPending: m.isPending, error: m.error as Error | null };
}

export function useValiderFacture() {
  const qc = useQueryClient();
  if (USE_MOCKS) {
    return { mutate: ({ id, utilisateurNom }: { id: string; utilisateurNom: string }) => validerFactureMock(id, utilisateurNom), mutateAsync: async (d: any) => { validerFactureMock(d.id, d.utilisateurNom); }, isPending: false, error: null };
  }
  const m = useMutation({
    mutationFn: ({ id }: { id: string }) => api.post(`/factures/${id}/valider/`, {}),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["factures"] }); qc.invalidateQueries({ queryKey: ["produits"] }); qc.invalidateQueries({ queryKey: ["stock"] }); },
  });
  return { mutate: m.mutate, mutateAsync: m.mutateAsync, isPending: m.isPending, error: m.error as Error | null };
}

// ═══════════════════════════════════════════════════════════════════════════════
// FOURNISSEURS
// ═══════════════════════════════════════════════════════════════════════════════
export function useFournisseurs(filters: Record<string, any> = {}): QueryResult<Fournisseur> {
  const [mock] = useFournisseursMock();
  const q = useQuery({ queryKey: ["fournisseurs"], queryFn: () => api.get<Page<Fournisseur> | Fournisseur[]>("/fournisseurs/?ordering=nom").then(unwrap), enabled: !USE_MOCKS });
  if (USE_MOCKS) {
    let d = mock;
    if (filters.agence) d = d.filter((f) => f.agence_id === filters.agence);
    return { data: d, isLoading: false, error: null, refetch: () => {} };
  }
  return { data: q.data ?? [], isLoading: q.isLoading, error: q.error as Error | null, refetch: q.refetch };
}

export function useCreateFournisseur(): MutResult<Fournisseur, Omit<Fournisseur, "id" | "code" | "encours">> {
  const qc = useQueryClient();
  const [, setMock] = useFournisseursMock();
  if (USE_MOCKS) {
    return {
      mutate: (d) => setMock((prev) => [{ ...d, id: `frn-${Date.now()}`, code: `FRN-${String(prev.length + 1).padStart(4, "0")}`, encours: 0 } as Fournisseur, ...prev]),
      mutateAsync: async (d) => { let r!: Fournisseur; setMock((prev) => { r = { ...d, id: `frn-${Date.now()}`, code: `FRN-${String(prev.length + 1).padStart(4, "0")}`, encours: 0 } as Fournisseur; return [r, ...prev]; }); return r; },
      isPending: false, error: null,
    };
  }
  const m = useMutation({ mutationFn: (d: any) => api.post<Fournisseur>("/fournisseurs/", d), onSuccess: () => qc.invalidateQueries({ queryKey: ["fournisseurs"] }) });
  return { mutate: m.mutate, mutateAsync: m.mutateAsync, isPending: m.isPending, error: m.error as Error | null };
}

export function useUpdateFournisseur(): MutResult<Fournisseur, Partial<Fournisseur> & { id: string }> {
  const qc = useQueryClient();
  const [, setMock] = useFournisseursMock();
  if (USE_MOCKS) {
    return {
      mutate: ({ id, ...d }) => setMock((prev) => prev.map((f) => f.id === id ? { ...f, ...d } : f)),
      mutateAsync: async ({ id, ...d }) => { let r!: Fournisseur; setMock((prev) => { r = { ...prev.find((f) => f.id === id)!, ...d }; return prev.map((f) => f.id === id ? r : f); }); return r; },
      isPending: false, error: null,
    };
  }
  const m = useMutation({ mutationFn: ({ id, ...d }: any) => api.patch<Fournisseur>(`/fournisseurs/${id}/`, d), onSuccess: () => qc.invalidateQueries({ queryKey: ["fournisseurs"] }) });
  return { mutate: m.mutate, mutateAsync: m.mutateAsync, isPending: m.isPending, error: m.error as Error | null };
}

// ═══════════════════════════════════════════════════════════════════════════════
// ACHATS
// ═══════════════════════════════════════════════════════════════════════════════
export function useAchats(filters: Record<string, any> = {}): QueryResult<CommandeAchat> {
  const [mock] = useAchatsMock();
  const q = useQuery({ queryKey: ["achats"], queryFn: () => api.get<Page<CommandeAchat> | CommandeAchat[]>("/achats/commandes/?ordering=-date_commande").then(unwrap), enabled: !USE_MOCKS });
  if (USE_MOCKS) {
    let d = mock;
    if (filters.agence) d = d.filter((a) => a.agence_id === filters.agence);
    return { data: d, isLoading: false, error: null, refetch: () => {} };
  }
  return { data: q.data ?? [], isLoading: q.isLoading, error: q.error as Error | null, refetch: q.refetch };
}

export function useCreateAchat(): MutResult<CommandeAchat, Omit<CommandeAchat, "id" | "numero" | "total_ht" | "total_ttc">> {
  const qc = useQueryClient();
  const [, setMock] = useAchatsMock();
  if (USE_MOCKS) {
    return {
      mutate: (d: any) => setMock((prev) => {
        const total_ht = d.lignes.reduce((s: number, l: any) => s + l.quantite * l.prix_unitaire, 0);
        return [{ ...d, id: `ach-${Date.now()}`, numero: `CMD-${new Date().getFullYear()}-${String(prev.length + 1).padStart(4, "0")}`, total_ht, total_ttc: Math.round(total_ht * 1.1925) }, ...prev];
      }),
      mutateAsync: async (d: any) => { let r!: CommandeAchat; setMock((prev) => { const total_ht = d.lignes.reduce((s: number, l: any) => s + l.quantite * l.prix_unitaire, 0); r = { ...d, id: `ach-${Date.now()}`, numero: `CMD-${new Date().getFullYear()}-${String(prev.length + 1).padStart(4, "0")}`, total_ht, total_ttc: Math.round(total_ht * 1.1925) }; return [r, ...prev]; }); return r; },
      isPending: false, error: null,
    };
  }
  const m = useMutation({ mutationFn: (d: any) => api.post<CommandeAchat>("/achats/commandes/", d), onSuccess: () => qc.invalidateQueries({ queryKey: ["achats"] }) });
  return { mutate: m.mutate, mutateAsync: m.mutateAsync, isPending: m.isPending, error: m.error as Error | null };
}

export function useReceptionnerAchat() {
  const qc = useQueryClient();
  if (USE_MOCKS) {
    return {
      mutate: ({ id, quantites, utilisateurNom }: { id: string; quantites: Record<string, number>; utilisateurNom: string }) => receptionnerCommandeMock(id, quantites, utilisateurNom),
      mutateAsync: async (d: any) => receptionnerCommandeMock(d.id, d.quantites, d.utilisateurNom),
      isPending: false, error: null,
    };
  }
  const m = useMutation({
    mutationFn: ({ id, quantites }: any) => api.post(`/achats/commandes/${id}/receptionner/`, { quantites }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["achats"] }); qc.invalidateQueries({ queryKey: ["produits"] }); qc.invalidateQueries({ queryKey: ["stock"] }); },
  });
  return { mutate: m.mutate, mutateAsync: m.mutateAsync, isPending: m.isPending, error: m.error as Error | null };
}

export function useReceptions(filters: Record<string, any> = {}): QueryResult<Reception> {
  const [mock] = useReceptionsMock();
  const q = useQuery({ queryKey: ["receptions"], queryFn: () => api.get<Page<Reception> | Reception[]>("/achats/receptions/?ordering=-date_reception").then(unwrap), enabled: !USE_MOCKS });
  if (USE_MOCKS) {
    let d = mock;
    if (filters.agence) d = d.filter((r) => r.agence_id === filters.agence);
    return { data: d, isLoading: false, error: null, refetch: () => {} };
  }
  return { data: q.data ?? [], isLoading: q.isLoading, error: q.error as Error | null, refetch: q.refetch };
}

// ═══════════════════════════════════════════════════════════════════════════════
// STOCK
// ═══════════════════════════════════════════════════════════════════════════════
export function useMouvementsStock(filters: Record<string, any> = {}): QueryResult<MouvementStock> {
  const [mock] = useMouvementsStockMock();
  const q = useQuery({ queryKey: ["stock"], queryFn: () => api.get<Page<MouvementStock> | MouvementStock[]>("/stock/mouvements/?ordering=-date").then(unwrap), enabled: !USE_MOCKS });
  if (USE_MOCKS) {
    let d = mock;
    if (filters.agence) d = d.filter((m) => m.agence_id === filters.agence);
    return { data: d, isLoading: false, error: null, refetch: () => {} };
  }
  return { data: q.data ?? [], isLoading: q.isLoading, error: q.error as Error | null, refetch: q.refetch };
}

export function useAjusterStock() {
  const qc = useQueryClient();
  if (USE_MOCKS) {
    return {
      mutate: ({ produit_id, quantite, motif, utilisateurNom, agenceId }: any) => ajusterStockMock(produit_id, quantite, "ajustement", motif, "", utilisateurNom, agenceId),
      mutateAsync: async (d: any) => { ajusterStockMock(d.produit_id, d.quantite, "ajustement", d.motif, "", d.utilisateurNom, d.agenceId); },
      isPending: false, error: null,
    };
  }
  const m = useMutation({
    mutationFn: (d: any) => api.post("/stock/mouvements/ajuster/", d),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["stock"] }); qc.invalidateQueries({ queryKey: ["produits"] }); },
  });
  return { mutate: m.mutate, mutateAsync: m.mutateAsync, isPending: m.isPending, error: m.error as Error | null };
}

// ═══════════════════════════════════════════════════════════════════════════════
// TRÉSORERIE
// ═══════════════════════════════════════════════════════════════════════════════
export function useSessions(filters: Record<string, any> = {}): QueryResult<SessionCaisse> {
  const [mock] = useSessionsMock();
  const q = useQuery({ queryKey: ["sessions", filters], queryFn: () => api.get<Page<SessionCaisse> | SessionCaisse[]>(`/tresorerie/sessions/${qs(filters)}`).then(unwrap), enabled: !USE_MOCKS });
  if (USE_MOCKS) {
    let d = mock;
    if (filters.agence) d = d.filter((s) => s.agence_id === filters.agence);
    return { data: d, isLoading: false, error: null, refetch: () => {} };
  }
  return { data: q.data ?? [], isLoading: q.isLoading, error: q.error as Error | null, refetch: q.refetch };
}

export function useMouvementsCaisse(filters: Record<string, any> = {}): QueryResult<MouvementCaisse> {
  const [mock] = useMouvementsMock();
  const q = useQuery({ queryKey: ["mouvements-caisse", filters], queryFn: () => api.get<Page<MouvementCaisse> | MouvementCaisse[]>(`/tresorerie/mouvements/${qs(filters)}`).then(unwrap), enabled: !USE_MOCKS });
  if (USE_MOCKS) {
    let d = mock;
    if (filters.agence) d = d.filter((m) => m.agence_id === filters.agence);
    return { data: d, isLoading: false, error: null, refetch: () => {} };
  }
  return { data: q.data ?? [], isLoading: q.isLoading, error: q.error as Error | null, refetch: q.refetch };
}

export function useReglements(filters: Record<string, any> = {}): QueryResult<Reglement> {
  const [mock] = useReglementsMock();
  const q = useQuery({ queryKey: ["reglements", filters], queryFn: () => api.get<Page<Reglement> | Reglement[]>(`/tresorerie/reglements/${qs(filters)}`).then(unwrap), enabled: !USE_MOCKS });
  if (USE_MOCKS) {
    let d = mock;
    if (filters.agence) d = d.filter((r) => r.agence_id === filters.agence);
    return { data: d, isLoading: false, error: null, refetch: () => {} };
  }
  return { data: q.data ?? [], isLoading: q.isLoading, error: q.error as Error | null, refetch: q.refetch };
}

// ═══════════════════════════════════════════════════════════════════════════════
// DASHBOARD
// ═══════════════════════════════════════════════════════════════════════════════
export interface DashboardData {
  ventes_jour: { total: number; nb: number };
  ventes_mois: { total: number; nb: number };
  ruptures: number;
  alertes_stock: number;
  clients_en_retard: number;
  ventes_7j: Array<{ jour: string; ttc: number }>;
}

export function useDashboard(agenceId?: string) {
  return useQuery({
    queryKey: ["dashboard", agenceId],
    queryFn: () => api.get<DashboardData>(`/rapports/dashboard/${agenceId ? qs({ agence: agenceId }) : ""}`),
    enabled: !USE_MOCKS,
    refetchInterval: 30_000, // refresh toutes les 30s
  });
}

// ═══════════════════════════════════════════════════════════════════════════════
// CATÉGORIES
// ═══════════════════════════════════════════════════════════════════════════════
export interface Categorie { id: string; nom: string; }

export function useCategories() {
  const q = useQuery({
    queryKey: ["categories"],
    queryFn: () => api.get<Categorie[]>("/categories/"),
    enabled: !USE_MOCKS,
    staleTime: 5 * 60_000, // 5 min - catégories changent rarement
  });

  if (USE_MOCKS) {
    const mockCats: Categorie[] = [
      { id: "cat-1", nom: "Outillage" },
      { id: "cat-2", nom: "Plomberie" },
      { id: "cat-3", nom: "Électricité" },
      { id: "cat-4", nom: "Peinture" },
      { id: "cat-5", nom: "Visserie" },
      { id: "cat-6", nom: "Quincaillerie" },
    ];
    return { data: mockCats, isLoading: false };
  }
  return { data: q.data ?? [], isLoading: q.isLoading };
}


// ═══════════════════════════════════════════════════════════════════════════════
// PARAMÈTRES & TVA
// ═══════════════════════════════════════════════════════════════════════════════
export interface AppParametres {
  tva: number;
  nom_societe: string;
  telephone: string;
  adresse: string;
  devise: string;
}

export function useParametres() {
  return useQuery({
    queryKey: ["parametres"],
    queryFn: () => api.get<AppParametres>("/parametres/"),
    staleTime: 60_000,
    enabled: !USE_MOCKS,
  });
}

export function useSaveParametres() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: Partial<AppParametres>) => api.post("/parametres/", data),
    onSuccess: () => {
      // Invalider TOUS les caches impactés par les paramètres globaux
      qc.invalidateQueries({ queryKey: ["parametres"] });
      qc.invalidateQueries({ queryKey: ["tva"] });
      qc.invalidateQueries({ queryKey: ["tva-global"] }); // ← TvaProvider context
      qc.invalidateQueries({ queryKey: ["dashboard"] });  // ← Dashboard recharge
    },
  });
}

export function useTVA() {
  return useQuery({
    queryKey: ["tva"],
    queryFn: () => api.get<{ tva: number }>("/parametres/tva/"),
    staleTime: 30_000,
    enabled: !USE_MOCKS,
  });
}

// ═══════════════════════════════════════════════════════════════════════════════
// GESTION UTILISATEURS (Admin)
// ═══════════════════════════════════════════════════════════════════════════════
export function useDeleteUtilisateur() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/utilisateurs/${id}/`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["utilisateurs"] }),
  });
}

export function useToggleUtilisateur() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.post(`/utilisateurs/${id}/toggle_actif/`, {}),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["utilisateurs"] }),
  });
}

// ═══════════════════════════════════════════════════════════════════════════════
// GESTION AGENCES (Admin)
// ═══════════════════════════════════════════════════════════════════════════════
export function useCreateAgence() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: Partial<Agence>) => api.post<Agence>("/agences/", data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["agences"] }),
  });
}

export function useToggleAgence() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.post(`/agences/${id}/toggle_actif/`, {}),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["agences"] }),
  });
}

// ═══════════════════════════════════════════════════════════════════════════════
// TRÉSORERIE — Sessions (ouvrir / fermer)
// ═══════════════════════════════════════════════════════════════════════════════
export function useOuvrirSession() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: { fond_initial: number }) =>
      api.post<SessionCaisse>("/tresorerie/sessions/", data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["sessions"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}

export function useFermerSession() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, fond_compte, motif_ecart }: { id: string; fond_compte: number; motif_ecart?: string }) =>
      api.post<SessionCaisse>(`/tresorerie/sessions/${id}/fermer/`, { fond_compte, motif_ecart }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["sessions"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      qc.invalidateQueries({ queryKey: ["mouvements-caisse"] });
    },
  });
}

export function useSessionActive() {
  const q = useQuery({
    queryKey: ["sessions", { statut: "ouverte" }],
    queryFn: () =>
      api.get<{ results?: SessionCaisse[]; } | SessionCaisse[]>("/tresorerie/sessions/?statut=ouverte").then((d) =>
        Array.isArray(d) ? d[0] ?? null : (d.results?.[0] ?? null)
      ),
    enabled: !USE_MOCKS,
    refetchInterval: 30_000,
  });
  return { session: q.data ?? null, isLoading: q.isLoading, refetch: q.refetch };
}

export function useSessionBilan(id: string | null) {
  return useQuery({
    queryKey: ["session-bilan", id],
    queryFn: () => api.get(`/tresorerie/sessions/${id}/bilan/`),
    enabled: !USE_MOCKS && !!id,
  });
}

// ═══════════════════════════════════════════════════════════════════════════════
// PAIEMENTS CLIENTS
// ═══════════════════════════════════════════════════════════════════════════════
export interface PaiementClientData {
  id: string; numero: string; client_id: string; client_nom: string;
  facture_numero: string; date: string; mode: string; montant: number; notes: string;
}

export function usePaiementsClients(filters: Record<string, any> = {}) {
  return useQuery({
    queryKey: ["paiements-clients", filters],
    queryFn: () => api.get<{ results?: PaiementClientData[] } | PaiementClientData[]>(
      `/paiements-clients/${qs(filters)}`
    ).then((d) => (Array.isArray(d) ? d : d.results ?? [])),
    enabled: !USE_MOCKS,
  });
}

export function usePayerClient() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ clientId, ...data }: { clientId: string; montant: number; mode: string; notes?: string; facture_numero?: string }) =>
      api.post<PaiementClientData>(`/clients/${clientId}/payer/`, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["clients"] });
      qc.invalidateQueries({ queryKey: ["paiements-clients"] });
      qc.invalidateQueries({ queryKey: ["sessions"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}

export function useHistoriqueClient(id: string | null) {
  return useQuery({
    queryKey: ["client-historique", id],
    queryFn: () => api.get(`/clients/${id}/historique/`),
    enabled: !USE_MOCKS && !!id,
  });
}

// ═══════════════════════════════════════════════════════════════════════════════
// RAPPORTS (connectés BD)
// ═══════════════════════════════════════════════════════════════════════════════
export interface RapportVentesData {
  totaux: { ht: number; tva: number; ttc: number; nb: number; marge_brute: number; marge_pct: number };
  par_mode: Array<{ mode_paiement: string; total: number; nb: number }>;
  evolution: Array<{ periode: string; ttc: number; ht: number; nb: number; marge_brute: number; marge_pct: number }>;
}

export interface RapportClientsData {
  par_client: Array<{
    client_id: string; client_nom: string; client_code: string; categorie: string;
    niveau_fidelite: string; solde_du: number; total_ttc: number; total_ht: number;
    nb_factures: number; marge_brute: number; marge_pct: number;
  }>;
}

export interface RapportSessionsData {
  sessions: Array<{
    id: string; numero: string; utilisateur: string; agence: string;
    ouverture_at: string; fermeture_at: string | null; statut: string;
    fond_initial: number; fond_compte: number | null; ecart: number | null;
    total_especes: number; total_mobile: number; total_virement: number; total_cheque: number;
    nb_factures: number; ca_ttc: number; ca_ht: number; marge_brute: number; marge_pct: number;
  }>;
}

export function useRapportVentes(params: Record<string, string> = {}) {
  return useQuery({
    queryKey: ["rapport-ventes", params],
    queryFn: () => api.get<RapportVentesData>(`/rapports/ventes/${qs(params)}`),
    enabled: !USE_MOCKS,
  });
}

export function useRapportClients(params: Record<string, string> = {}) {
  return useQuery({
    queryKey: ["rapport-clients", params],
    queryFn: () => api.get<RapportClientsData>(`/rapports/clients/${qs(params)}`),
    enabled: !USE_MOCKS,
  });
}

export function useRapportSessions(params: Record<string, string> = {}) {
  return useQuery({
    queryKey: ["rapport-sessions", params],
    queryFn: () => api.get<RapportSessionsData>(`/rapports/sessions/${qs(params)}`),
    enabled: !USE_MOCKS,
  });
}

export function useRapportStock() {
  return useQuery({
    queryKey: ["rapport-stock"],
    queryFn: () => api.get("/rapports/stock/"),
    enabled: !USE_MOCKS,
  });
}

export function useRapportTresorerie(params: Record<string, string> = {}) {
  return useQuery({
    queryKey: ["rapport-tresorerie", params],
    queryFn: () => api.get(`/rapports/tresorerie/${qs(params)}`),
    enabled: !USE_MOCKS,
  });
}
