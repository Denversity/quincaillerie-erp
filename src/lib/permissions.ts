import type { Role } from "./types";

export type Permission =
  | "dashboard.view"
  | "ventes.create"
  | "ventes.cancel"
  | "ventes.discount"
  | "factures.view"
  | "factures.print"
  | "factures.cancel"
  | "clients.view"
  | "clients.edit"
  | "clients.credit"
  | "produits.view"
  | "produits.edit"
  | "stock.adjust"
  | "stock.view"
  | "stock.transfer"
  | "stock.inventory"
  | "achats.view"
  | "achats.create"
  | "achats.receive"
  | "fournisseurs.view"
  | "fournisseurs.edit"
  | "tresorerie.view"
  | "tresorerie.session"
  | "tresorerie.reglement"
  | "tresorerie.depense"
  | "rapports.view"
  | "rapports.export"
  | "parametres.view"
  | "parametres.edit"
  | "users.manage";

export const ALL_PERMISSIONS: { key: Permission; label: string; group: string }[] = [
  { key: "dashboard.view", label: "Voir tableau de bord", group: "Pilotage" },
  { key: "rapports.view", label: "Consulter rapports", group: "Pilotage" },
  { key: "rapports.export", label: "Exporter rapports (CSV)", group: "Pilotage" },
  { key: "ventes.create", label: "Encaisser une vente", group: "Ventes" },
  { key: "ventes.discount", label: "Appliquer une remise", group: "Ventes" },
  { key: "ventes.cancel", label: "Annuler une vente", group: "Ventes" },
  { key: "factures.view", label: "Consulter factures", group: "Factures" },
  { key: "factures.print", label: "Imprimer / réimprimer", group: "Factures" },
  { key: "factures.cancel", label: "Annuler une facture", group: "Factures" },
  { key: "clients.view", label: "Voir clients", group: "Clients" },
  { key: "clients.edit", label: "Modifier clients", group: "Clients" },
  { key: "clients.credit", label: "Gérer crédit / encours", group: "Clients" },
  { key: "produits.view", label: "Catalogue produits", group: "Stock" },
  { key: "produits.edit", label: "Modifier produits", group: "Stock" },
  { key: "stock.adjust", label: "Ajuster le stock", group: "Stock" },
  { key: "stock.view", label: "Voir mouvements de stock", group: "Stock" },
  { key: "stock.transfer", label: "Transferts inter-agences", group: "Stock" },
  { key: "stock.inventory", label: "Inventaires tournants", group: "Stock" },
  { key: "achats.view", label: "Voir commandes achats", group: "Achats" },
  { key: "achats.create", label: "Créer commande achat", group: "Achats" },
  { key: "achats.receive", label: "Réceptionner marchandise", group: "Achats" },
  { key: "fournisseurs.view", label: "Voir fournisseurs", group: "Achats" },
  { key: "fournisseurs.edit", label: "Modifier fournisseurs", group: "Achats" },
  { key: "tresorerie.view", label: "Trésorerie", group: "Finance" },
  { key: "tresorerie.session", label: "Ouvrir/fermer caisse", group: "Finance" },
  { key: "tresorerie.reglement", label: "Encaisser règlement client", group: "Finance" },
  { key: "tresorerie.depense", label: "Saisir dépense / sortie", group: "Finance" },
  { key: "parametres.view", label: "Voir paramètres", group: "Administration" },
  { key: "parametres.edit", label: "Modifier paramètres", group: "Administration" },
  { key: "users.manage", label: "Gérer les utilisateurs", group: "Administration" },
];

const ALL_KEYS = ALL_PERMISSIONS.map((p) => p.key);

export const DEFAULT_ROLE_MATRIX: Record<Role, Permission[]> = {
  administrateur: [...ALL_KEYS],
  responsable: [
    "dashboard.view", "rapports.view", "rapports.export",
    "ventes.create", "ventes.discount", "ventes.cancel",
    "factures.view", "factures.print", "factures.cancel",
    "clients.view", "clients.edit", "clients.credit",
    "produits.view", "produits.edit", "stock.adjust",
    "stock.view", "stock.transfer", "stock.inventory",
    "achats.view", "achats.create", "achats.receive",
    "fournisseurs.view", "fournisseurs.edit",
    "tresorerie.view", "tresorerie.session", "tresorerie.reglement", "tresorerie.depense",
    "parametres.view",
  ],
  vendeur: [
    "dashboard.view",
    "ventes.create", "ventes.discount",
    "factures.view", "factures.print",
    "clients.view", "clients.edit",
    "produits.view",
    "tresorerie.view", "tresorerie.session", "tresorerie.reglement",
  ],
  magasinier: [
    "dashboard.view",
    "produits.view", "produits.edit", "stock.adjust",
    "stock.view", "stock.transfer", "stock.inventory",
    "achats.view", "achats.receive",
    "fournisseurs.view",
  ],
  livreur: [
    "dashboard.view",
    "factures.view",
    "clients.view",
  ],
};

export const ROLE_LABELS: Record<Role, string> = {
  administrateur: "Administrateur",
  responsable: "Responsable d'agence",
  vendeur: "Vendeur / Caissier",
  magasinier: "Magasinier",
  livreur: "Livreur",
};
