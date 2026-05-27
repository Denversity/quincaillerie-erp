/**
 * Store global partagé entre toutes les pages (mock).
 * Remplace les useState locaux isolés par un état centralisé.
 * En production, ce serait React Query + API Django.
 */
import { useState, useEffect, useCallback } from "react";
import {
  mockProduits, mockClients, mockFactures, mockFournisseurs,
  mockAchats, mockReceptions, mockMouvementsStock,
  mockSessions, mockMouvements, mockReglements,
} from "./mock-data";
import type {
  Produit, Client, Facture, Fournisseur,
  CommandeAchat, Reception, MouvementStock,
  SessionCaisse, MouvementCaisse, Reglement,
} from "./types";

// ─── État global en mémoire (singleton) ──────────────────────────────────────
const state = {
  produits:   [...mockProduits]   as Produit[],
  clients:    [...mockClients]    as Client[],
  factures:   [...mockFactures]   as Facture[],
  fournisseurs:[...mockFournisseurs] as Fournisseur[],
  achats:     [...mockAchats]     as CommandeAchat[],
  receptions: [...mockReceptions] as Reception[],
  mouvementsStock: [...mockMouvementsStock] as MouvementStock[],
  sessions:   [...mockSessions]   as SessionCaisse[],
  mouvements: [...mockMouvements] as MouvementCaisse[],
  reglements: [...mockReglements] as Reglement[],
};

// Abonnés par clé
const listeners: Record<string, Set<() => void>> = {};

function subscribe(key: string, fn: () => void) {
  if (!listeners[key]) listeners[key] = new Set();
  listeners[key].add(fn);
  return () => listeners[key].delete(fn);
}

function notify(key: string) {
  listeners[key]?.forEach((fn) => fn());
}

// ─── Hook générique ───────────────────────────────────────────────────────────
function useStore<K extends keyof typeof state>(key: K) {
  const [, forceUpdate] = useState(0);

  useEffect(() => {
    return subscribe(key, () => forceUpdate((n) => n + 1));
  }, [key]);

  const set = useCallback((updater: (prev: typeof state[K]) => typeof state[K]) => {
    (state[key] as typeof state[K]) = updater(state[key] as typeof state[K]);
    notify(key);
  }, [key]);

  return [state[key] as typeof state[K], set] as const;
}

// ─── Hooks spécialisés ────────────────────────────────────────────────────────
export const useProduits    = () => useStore("produits");
export const useClients     = () => useStore("clients");
export const useFactures    = () => useStore("factures");
export const useFournisseurs= () => useStore("fournisseurs");
export const useAchats      = () => useStore("achats");
export const useReceptions  = () => useStore("receptions");
export const useMouvementsStock = () => useStore("mouvementsStock");
export const useSessions    = () => useStore("sessions");
export const useMouvements  = () => useStore("mouvements");
export const useReglements  = () => useStore("reglements");

// ─── Actions métier ──────────────────────────────────────────────────────────

/** Ajouter un mouvement de stock ET mettre à jour le stock du produit */
export function ajusterStock(
  produitId: string,
  delta: number,
  type: MouvementStock["type"],
  motif: string,
  reference: string,
  utilisateurNom: string,
  agenceId: string,
) {
  const produit = state.produits.find((p) => p.id === produitId);
  if (!produit) return;
  const stockAvant = produit.stock_actuel;
  const stockApres = stockAvant + delta;

  // Mise à jour produit
  state.produits = state.produits.map((p) =>
    p.id === produitId ? { ...p, stock_actuel: stockApres } : p
  );
  notify("produits");

  // Enregistrement mouvement
  const mvt: MouvementStock = {
    id: `mvt-${Date.now()}`,
    date: new Date().toISOString(),
    produit_id: produitId,
    produit_code: produit.code,
    produit_nom: produit.nom,
    type,
    quantite: delta,
    stock_avant: stockAvant,
    stock_apres: stockApres,
    motif,
    reference,
    utilisateur_nom: utilisateurNom,
    agence_id: agenceId,
  };
  state.mouvementsStock = [mvt, ...state.mouvementsStock];
  notify("mouvementsStock");
}

/** Valider une facture : décrémenter le stock de chaque ligne */
export function validerFacture(factureId: string, utilisateurNom: string) {
  const facture = state.factures.find((f) => f.id === factureId);
  if (!facture || facture.statut !== "brouillon") return;
  facture.lignes?.forEach((l) => {
    ajusterStock(l.produit_id, -l.quantite, "sortie",
      `Vente ${facture.numero}`, facture.numero, utilisateurNom, facture.agence_id);
  });
  state.factures = state.factures.map((f) =>
    f.id === factureId ? { ...f, statut: "validee" } : f
  );
  notify("factures");
}

/** Réceptionner une commande achat : incrémenter le stock */
export function receptionnerCommande(
  achatId: string,
  quantites: Record<string, number>,
  utilisateurNom: string,
) {
  const achat = state.achats.find((a) => a.id === achatId);
  if (!achat) return;

  const lignesRec = achat.lignes
    .map((l) => ({
      ...l,
      quantite: Math.max(0, Math.min(l.quantite - l.quantite_recue, quantites[l.produit_id] ?? 0)),
    }))
    .filter((l) => l.quantite > 0);

  if (lignesRec.length === 0) return null;

  // Mise à jour stock
  lignesRec.forEach((l) => {
    ajusterStock(l.produit_id, l.quantite, "entree",
      `Réception ${achat.numero}`, achat.numero, utilisateurNom, achat.agence_id);
  });

  // Mise à jour commande
  const updated = {
    ...achat,
    lignes: achat.lignes.map((l) => {
      const r = lignesRec.find((x) => x.produit_id === l.produit_id);
      return r ? { ...l, quantite_recue: l.quantite_recue + r.quantite } : l;
    }),
  };
  const totalRecu = updated.lignes.reduce((s, l) => s + l.quantite_recue, 0);
  const totalCmd  = updated.lignes.reduce((s, l) => s + l.quantite, 0);
  updated.statut  = totalRecu >= totalCmd ? "receptionnee" : totalRecu > 0 ? "partielle" : "envoyee";

  state.achats = state.achats.map((a) => (a.id === achatId ? updated : a));
  notify("achats");

  const reception: Reception = {
    id: `rec-${Date.now()}`,
    numero: `REC-2026-${String(state.receptions.length + 1).padStart(4, "0")}`,
    commande_id: achat.id,
    commande_numero: achat.numero,
    date_reception: new Date().toISOString(),
    utilisateur_nom: utilisateurNom,
    lignes: lignesRec.map((l) => ({ produit_id: l.produit_id, designation: l.designation, quantite: l.quantite })),
    agence_id: achat.agence_id,
  };
  state.receptions = [reception, ...state.receptions];
  notify("receptions");

  return reception;
}
