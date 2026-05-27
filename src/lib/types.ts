export type Role =
  | "administrateur"
  | "responsable"
  | "vendeur"
  | "magasinier"
  | "livreur";

export interface Agence {
  id: string;
  code: string;
  nom: string;
  ville: string;
}

export interface Utilisateur {
  id: string;
  nom: string;
  login: string;
  role: Role;
  agence_id: string;
  actif: boolean;
}

export interface Produit {
  id: string;
  code: string;
  nom: string;
  categorie: string;
  unite: string;
  prix_vente: number;
  prix_achat: number;
  tva: number;
  stock_actuel: number;
  stock_minimum: number;
  emplacement?: string;
  agence_id: string;
  actif: boolean;
}

export interface Client {
  id: string;
  code: string;
  nom: string;
  telephone?: string;
  categorie: "particulier" | "professionnel" | "revendeur";
  plafond_credit: number;
  solde_du: number;
  points_fidelite: number;
  niveau_fidelite: "Bronze" | "Argent" | "Or" | "Platine";
  agence_id: string;
}

export interface LigneFacture {
  produit_id: string;
  designation: string;
  quantite: number;
  prix_unitaire: number;
  remise: number;
  total_ht: number;
}

export interface Facture {
  id: string;
  numero: string;
  type: "vente" | "avoir" | "devis";
  statut: "brouillon" | "validee" | "annulee";
  client_id?: string;
  client_nom?: string;
  utilisateur_nom: string;
  date_facture: string;
  total_ttc: number;
  mode_paiement: "especes" | "mobile_money" | "virement" | "credit";
  agence_id: string;
  lignes?: LigneFacture[];
}

export interface Fournisseur {
  id: string;
  code: string;
  nom: string;
  contact?: string;
  telephone?: string;
  email?: string;
  ville?: string;
  delai_livraison_j: number;
  encours: number;
  agence_id: string;
}

export interface LigneAchat {
  produit_id: string;
  designation: string;
  quantite: number;
  quantite_recue: number;
  prix_unitaire: number;
  total_ht: number;
}

export interface CommandeAchat {
  id: string;
  numero: string;
  fournisseur_id: string;
  fournisseur_nom: string;
  date_commande: string;
  date_livraison_prevue?: string;
  statut: "brouillon" | "envoyee" | "partielle" | "receptionnee" | "annulee";
  total_ht: number;
  total_ttc: number;
  utilisateur_nom: string;
  agence_id: string;
  lignes: LigneAchat[];
}

export interface Reception {
  id: string;
  numero: string;
  commande_id: string;
  commande_numero: string;
  date_reception: string;
  utilisateur_nom: string;
  lignes: { produit_id: string; designation: string; quantite: number }[];
  agence_id: string;
}

// ============= Trésorerie =============

export type ModePaiement =
  | "especes"
  | "mobile_money"
  | "virement"
  | "cheque"
  | "credit";

export interface SessionCaisse {
  id: string;
  numero: string;
  utilisateur_nom: string;
  agence_id: string;
  ouverture_at: string;
  fermeture_at?: string;
  fond_initial: number;
  fond_compte?: number; // saisi à la fermeture
  total_especes: number; // calculé : ventes espèces de la session
  total_mobile: number;
  total_virement: number;
  total_cheque: number;
  ecart?: number; // fond_compte - (fond_initial + total_especes - sorties_especes)
  statut: "ouverte" | "fermee";
}

export type TypeMouvement =
  | "vente"
  | "reglement_client"
  | "achat"
  | "depense"
  | "apport"
  | "retrait"
  | "transfert";

export interface MouvementCaisse {
  id: string;
  date: string;
  session_id?: string;
  type: TypeMouvement;
  mode: ModePaiement;
  libelle: string;
  montant: number; // positif = entrée, négatif = sortie
  reference?: string; // ex: numéro facture / règlement
  utilisateur_nom: string;
  agence_id: string;
}

export interface Reglement {
  id: string;
  numero: string;
  client_id: string;
  client_nom: string;
  facture_numero?: string;
  date: string;
  mode: ModePaiement;
  montant: number;
  utilisateur_nom: string;
  agence_id: string;
  notes?: string;
}

// ============= Stock =============

export type TypeMouvementStock =
  | "entree"
  | "sortie"
  | "ajustement"
  | "transfert_out"
  | "transfert_in"
  | "inventaire";

export interface MouvementStock {
  id: string;
  date: string;
  produit_id: string;
  produit_code: string;
  produit_nom: string;
  type: TypeMouvementStock;
  quantite: number; // signé : + entrée, - sortie
  stock_avant: number;
  stock_apres: number;
  motif: string;
  reference?: string; // ex : RCP-..., TRF-..., INV-...
  utilisateur_nom: string;
  agence_id: string;
}

export interface LigneTransfert {
  produit_id: string;
  produit_code: string;
  designation: string;
  quantite_demandee: number;
  quantite_envoyee: number;
  quantite_recue: number;
}

export interface TransfertStock {
  id: string;
  numero: string;
  agence_source_id: string;
  agence_dest_id: string;
  date_creation: string;
  date_envoi?: string;
  date_reception?: string;
  statut: "brouillon" | "en_transit" | "recu_partiel" | "recu" | "annule";
  utilisateur_nom: string;
  notes?: string;
  lignes: LigneTransfert[];
}

export interface LigneInventaire {
  produit_id: string;
  produit_code: string;
  designation: string;
  stock_theorique: number;
  stock_compte: number | null;
  ecart: number;
}

export interface Inventaire {
  id: string;
  numero: string;
  date_creation: string;
  date_cloture?: string;
  type: "tournant" | "general";
  zone?: string;
  statut: "en_cours" | "valide" | "annule";
  utilisateur_nom: string;
  agence_id: string;
  lignes: LigneInventaire[];
}