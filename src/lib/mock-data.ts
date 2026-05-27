import type {
  Agence,
  Client,
  CommandeAchat,
  Facture,
  Fournisseur,
  Inventaire,
  MouvementStock,
  MouvementCaisse,
  Produit,
  Reception,
  Reglement,
  SessionCaisse,
  TransfertStock,
  Utilisateur,
} from "./types";

export const mockAgences: Agence[] = [
  { id: "ag-1", code: "YDE-01", nom: "Quincaillerie Familiale — Centre", ville: "Yaoundé" },
  { id: "ag-2", code: "YDE-02", nom: "Quincaillerie Familiale — Mvog-Mbi", ville: "Yaoundé" },
];

export const mockUtilisateur: Utilisateur = {
  id: "u-1",
  nom: "Awono Jean-Claude",
  login: "admin",
  role: "administrateur",
  agence_id: "ag-1",
  actif: true,
};

const cats = ["Outillage", "Plomberie", "Électricité", "Peinture", "Visserie", "Quincaillerie"];
const noms = [
  "Marteau charpentier 500g", "Tournevis cruciforme PH2", "Clé à molette 250mm",
  "Scie égoïne 22\"", "Niveau à bulle 60cm", "Mètre ruban 5m",
  "Tube PVC Ø32 (3m)", "Coude PVC 90° Ø32", "Robinet laiton 1/2\"",
  "Joint silicone sanitaire", "Câble électrique 2.5mm² (m)", "Disjoncteur 16A bipolaire",
  "Prise murale Schuko 16A", "Interrupteur va-et-vient", "Ampoule LED 9W E27",
  "Peinture acrylique blanche 5L", "Rouleau peinture anti-goutte", "Pinceau plat 50mm",
  "Vis bois 4×40 (boîte 100)", "Cheville Molly M5 (sachet)", "Boulon M8×60 inox",
  "Cadenas laiton 50mm", "Charnière inox 100mm", "Poignée porte aluminium",
];

export const mockProduits: Produit[] = noms.map((nom, i) => {
  const prix_achat = 500 + ((i * 173) % 9500);
  const marge = 1.25 + ((i % 5) * 0.08);
  return {
    id: `p-${i + 1}`,
    code: `ART-${String(1001 + i).padStart(4, "0")}`,
    nom,
    categorie: cats[i % cats.length],
    unite: i % 7 === 0 ? "m" : "pce",
    prix_achat,
    prix_vente: Math.round((prix_achat * marge) / 25) * 25,
    tva: 19.25,
    stock_actuel: i % 11 === 0 ? 0 : ((i * 7) % 60) + (i % 4),
    stock_minimum: 5,
    emplacement: `${"ABCDEF"[i % 6]}${(i % 5) + 1}-E${(i % 4) + 1}`,
    agence_id: i % 5 === 0 ? "ag-2" : "ag-1",
    actif: true,
  };
});

export const mockClients: Client[] = [
  { id: "c-1", code: "CLI-0001", nom: "Entreprise Mballa BTP", telephone: "+237 690 11 22 33", categorie: "professionnel", plafond_credit: 500000, solde_du: 125000, points_fidelite: 1820, niveau_fidelite: "Or", agence_id: "ag-1" },
  { id: "c-2", code: "CLI-0002", nom: "Ngono Marie", telephone: "+237 677 44 55 66", categorie: "particulier", plafond_credit: 0, solde_du: 0, points_fidelite: 240, niveau_fidelite: "Bronze", agence_id: "ag-1" },
  { id: "c-3", code: "CLI-0003", nom: "Plomberie Express SARL", telephone: "+237 655 77 88 99", categorie: "revendeur", plafond_credit: 1500000, solde_du: 480000, points_fidelite: 5400, niveau_fidelite: "Platine", agence_id: "ag-1" },
  { id: "c-4", code: "CLI-0004", nom: "Atangana Paul", telephone: "+237 698 12 34 56", categorie: "particulier", plafond_credit: 0, solde_du: 0, points_fidelite: 80, niveau_fidelite: "Bronze", agence_id: "ag-2" },
  { id: "c-5", code: "CLI-0005", nom: "Cabinet Architecte Owona", telephone: "+237 691 33 22 11", categorie: "professionnel", plafond_credit: 800000, solde_du: 0, points_fidelite: 760, niveau_fidelite: "Argent", agence_id: "ag-1" },
];

export const mockFactures: Facture[] = [
  { id: "f-1", numero: "FAC-2026-00214", type: "vente", statut: "validee", client_id: "c-1", client_nom: "Entreprise Mballa BTP", utilisateur_nom: "Awono J-C", date_facture: "2026-05-08T09:14:00", total_ttc: 187500, mode_paiement: "credit", agence_id: "ag-1" },
  { id: "f-2", numero: "FAC-2026-00213", type: "vente", statut: "validee", client_nom: "Comptoir", utilisateur_nom: "Ngo Bissi", date_facture: "2026-05-08T08:42:00", total_ttc: 24750, mode_paiement: "especes", agence_id: "ag-1" },
  { id: "f-3", numero: "FAC-2026-00212", type: "vente", statut: "validee", client_id: "c-3", client_nom: "Plomberie Express SARL", utilisateur_nom: "Awono J-C", date_facture: "2026-05-08T08:05:00", total_ttc: 412300, mode_paiement: "mobile_money", agence_id: "ag-1" },
  { id: "f-4", numero: "FAC-2026-00211", type: "vente", statut: "validee", client_nom: "Comptoir", utilisateur_nom: "Mbarga Eric", date_facture: "2026-05-07T17:51:00", total_ttc: 6800, mode_paiement: "especes", agence_id: "ag-1" },
  { id: "f-5", numero: "FAC-2026-00210", type: "vente", statut: "annulee", client_nom: "Comptoir", utilisateur_nom: "Ngo Bissi", date_facture: "2026-05-07T16:20:00", total_ttc: 18900, mode_paiement: "especes", agence_id: "ag-1" },
];

export const ventesParJour = [
  { jour: "Ven 02", ttc: 642000 },
  { jour: "Sam 03", ttc: 891000 },
  { jour: "Dim 04", ttc: 312000 },
  { jour: "Lun 05", ttc: 728000 },
  { jour: "Mar 06", ttc: 815000 },
  { jour: "Mer 07", ttc: 967000 },
  { jour: "Jeu 08", ttc: 631350 },
];

// Lignes pour les factures principales (mock complet pour la page détail)
const lignesF1 = [
  { produit_id: "p-1", designation: "Marteau charpentier 500g", quantite: 4, prix_unitaire: 4500, remise: 0, total_ht: 18000 },
  { produit_id: "p-7", designation: "Tube PVC Ø32 (3m)", quantite: 12, prix_unitaire: 2750, remise: 5, total_ht: 31350 },
  { produit_id: "p-11", designation: "Câble électrique 2.5mm² (m)", quantite: 50, prix_unitaire: 850, remise: 0, total_ht: 42500 },
  { produit_id: "p-19", designation: "Vis bois 4×40 (boîte 100)", quantite: 8, prix_unitaire: 3200, remise: 0, total_ht: 25600 },
  { produit_id: "p-22", designation: "Cadenas laiton 50mm", quantite: 6, prix_unitaire: 5400, remise: 0, total_ht: 32400 },
];
const lignesF3 = [
  { produit_id: "p-7", designation: "Tube PVC Ø32 (3m)", quantite: 60, prix_unitaire: 2750, remise: 8, total_ht: 151800 },
  { produit_id: "p-8", designation: "Coude PVC 90° Ø32", quantite: 100, prix_unitaire: 450, remise: 0, total_ht: 45000 },
  { produit_id: "p-9", designation: "Robinet laiton 1/2\"", quantite: 25, prix_unitaire: 6800, remise: 5, total_ht: 161500 },
];

mockFactures[0].lignes = lignesF1;
mockFactures[2].lignes = lignesF3;

export const mockFournisseurs: Fournisseur[] = [
  { id: "fr-1", code: "FRN-001", nom: "Société Camerounaise d'Outillage", contact: "M. Eboa", telephone: "+237 233 42 11 22", email: "contact@sco.cm", ville: "Douala", delai_livraison_j: 5, encours: 1850000, agence_id: "ag-1" },
  { id: "fr-2", code: "FRN-002", nom: "Plomberie Import SARL", contact: "Mme Tchakounté", telephone: "+237 233 50 88 77", email: "ventes@plombimport.cm", ville: "Douala", delai_livraison_j: 3, encours: 620000, agence_id: "ag-1" },
  { id: "fr-3", code: "FRN-003", nom: "ElectroDistrib CEMAC", contact: "M. Nkoa", telephone: "+237 222 30 10 40", email: "info@electrodistrib.cm", ville: "Yaoundé", delai_livraison_j: 2, encours: 0, agence_id: "ag-1" },
  { id: "fr-4", code: "FRN-004", nom: "Peintures du Mungo", contact: "Mme Effa", telephone: "+237 698 11 33 55", email: "commercial@peinturesmungo.cm", ville: "Nkongsamba", delai_livraison_j: 7, encours: 245000, agence_id: "ag-2" },
];

export const mockAchats: CommandeAchat[] = [
  {
    id: "ach-1",
    numero: "CMD-2026-0042",
    fournisseur_id: "fr-1",
    fournisseur_nom: "Société Camerounaise d'Outillage",
    date_commande: "2026-05-02T10:30:00",
    date_livraison_prevue: "2026-05-09",
    statut: "partielle",
    utilisateur_nom: "Awono J-C",
    agence_id: "ag-1",
    lignes: [
      { produit_id: "p-1", designation: "Marteau charpentier 500g", quantite: 50, quantite_recue: 50, prix_unitaire: 3200, total_ht: 160000 },
      { produit_id: "p-2", designation: "Tournevis cruciforme PH2", quantite: 100, quantite_recue: 60, prix_unitaire: 950, total_ht: 95000 },
      { produit_id: "p-3", designation: "Clé à molette 250mm", quantite: 30, quantite_recue: 0, prix_unitaire: 4800, total_ht: 144000 },
    ],
    total_ht: 399000,
    total_ttc: Math.round(399000 * 1.1925),
  },
  {
    id: "ach-2",
    numero: "CMD-2026-0041",
    fournisseur_id: "fr-2",
    fournisseur_nom: "Plomberie Import SARL",
    date_commande: "2026-05-01T14:15:00",
    date_livraison_prevue: "2026-05-04",
    statut: "receptionnee",
    utilisateur_nom: "Mbarga Eric",
    agence_id: "ag-1",
    lignes: [
      { produit_id: "p-7", designation: "Tube PVC Ø32 (3m)", quantite: 200, quantite_recue: 200, prix_unitaire: 1800, total_ht: 360000 },
      { produit_id: "p-9", designation: "Robinet laiton 1/2\"", quantite: 80, quantite_recue: 80, prix_unitaire: 4500, total_ht: 360000 },
    ],
    total_ht: 720000,
    total_ttc: Math.round(720000 * 1.1925),
  },
  {
    id: "ach-3",
    numero: "CMD-2026-0040",
    fournisseur_id: "fr-3",
    fournisseur_nom: "ElectroDistrib CEMAC",
    date_commande: "2026-04-28T09:00:00",
    date_livraison_prevue: "2026-04-30",
    statut: "envoyee",
    utilisateur_nom: "Awono J-C",
    agence_id: "ag-1",
    lignes: [
      { produit_id: "p-11", designation: "Câble électrique 2.5mm² (m)", quantite: 500, quantite_recue: 0, prix_unitaire: 620, total_ht: 310000 },
      { produit_id: "p-12", designation: "Disjoncteur 16A bipolaire", quantite: 40, quantite_recue: 0, prix_unitaire: 5200, total_ht: 208000 },
    ],
    total_ht: 518000,
    total_ttc: Math.round(518000 * 1.1925),
  },
  {
    id: "ach-4",
    numero: "CMD-2026-0039",
    fournisseur_id: "fr-4",
    fournisseur_nom: "Peintures du Mungo",
    date_commande: "2026-04-25T11:45:00",
    date_livraison_prevue: "2026-05-02",
    statut: "brouillon",
    utilisateur_nom: "Ngo Bissi",
    agence_id: "ag-2",
    lignes: [
      { produit_id: "p-16", designation: "Peinture acrylique blanche 5L", quantite: 24, quantite_recue: 0, prix_unitaire: 14500, total_ht: 348000 },
    ],
    total_ht: 348000,
    total_ttc: Math.round(348000 * 1.1925),
  },
];

export const mockReceptions: Reception[] = [
  {
    id: "rec-1",
    numero: "REC-2026-0028",
    commande_id: "ach-1",
    commande_numero: "CMD-2026-0042",
    date_reception: "2026-05-06T08:30:00",
    utilisateur_nom: "Mbarga Eric",
    agence_id: "ag-1",
    lignes: [
      { produit_id: "p-1", designation: "Marteau charpentier 500g", quantite: 50 },
      { produit_id: "p-2", designation: "Tournevis cruciforme PH2", quantite: 60 },
    ],
  },
  {
    id: "rec-2",
    numero: "REC-2026-0027",
    commande_id: "ach-2",
    commande_numero: "CMD-2026-0041",
    date_reception: "2026-05-04T15:10:00",
    utilisateur_nom: "Mbarga Eric",
    agence_id: "ag-1",
    lignes: [
      { produit_id: "p-7", designation: "Tube PVC Ø32 (3m)", quantite: 200 },
      { produit_id: "p-9", designation: "Robinet laiton 1/2\"", quantite: 80 },
    ],
  },
];

// Top produits sur 30j (mock pour le rapport)
export const topProduits30j = [
  { produit_id: "p-7", designation: "Tube PVC Ø32 (3m)", quantite: 412, ca: 1133000 },
  { produit_id: "p-11", designation: "Câble électrique 2.5mm² (m)", quantite: 1850, ca: 1572500 },
  { produit_id: "p-1", designation: "Marteau charpentier 500g", quantite: 96, ca: 432000 },
  { produit_id: "p-19", designation: "Vis bois 4×40 (boîte 100)", quantite: 240, ca: 768000 },
  { produit_id: "p-15", designation: "Ampoule LED 9W E27", quantite: 320, ca: 480000 },
  { produit_id: "p-22", designation: "Cadenas laiton 50mm", quantite: 78, ca: 421200 },
  { produit_id: "p-9", designation: "Robinet laiton 1/2\"", quantite: 145, ca: 986000 },
];

// ============= Trésorerie =============

export const mockSessions: SessionCaisse[] = [
  {
    id: "ses-1",
    numero: "CAI-2026-0072",
    utilisateur_nom: "Ngo Bissi",
    agence_id: "ag-1",
    ouverture_at: "2026-05-08T08:00:00",
    fond_initial: 50000,
    total_especes: 31550,
    total_mobile: 412300,
    total_virement: 0,
    total_cheque: 0,
    statut: "ouverte",
  },
  {
    id: "ses-2",
    numero: "CAI-2026-0071",
    utilisateur_nom: "Mbarga Eric",
    agence_id: "ag-1",
    ouverture_at: "2026-05-07T08:05:00",
    fermeture_at: "2026-05-07T19:30:00",
    fond_initial: 50000,
    fond_compte: 168400,
    total_especes: 118500,
    total_mobile: 234000,
    total_virement: 0,
    total_cheque: 0,
    ecart: -100,
    statut: "fermee",
  },
  {
    id: "ses-3",
    numero: "CAI-2026-0070",
    utilisateur_nom: "Ngo Bissi",
    agence_id: "ag-1",
    ouverture_at: "2026-05-06T08:00:00",
    fermeture_at: "2026-05-06T19:15:00",
    fond_initial: 50000,
    fond_compte: 192300,
    total_especes: 142300,
    total_mobile: 198000,
    total_virement: 75000,
    total_cheque: 0,
    ecart: 0,
    statut: "fermee",
  },
];

export const mockMouvements: MouvementCaisse[] = [
  { id: "mv-1", date: "2026-05-08T09:14:00", session_id: "ses-1", type: "vente", mode: "credit", libelle: "Vente FAC-2026-00214 — Mballa BTP", montant: 187500, reference: "FAC-2026-00214", utilisateur_nom: "Awono J-C", agence_id: "ag-1" },
  { id: "mv-2", date: "2026-05-08T08:42:00", session_id: "ses-1", type: "vente", mode: "especes", libelle: "Vente FAC-2026-00213 — Comptoir", montant: 24750, reference: "FAC-2026-00213", utilisateur_nom: "Ngo Bissi", agence_id: "ag-1" },
  { id: "mv-3", date: "2026-05-08T08:05:00", session_id: "ses-1", type: "vente", mode: "mobile_money", libelle: "Vente FAC-2026-00212 — Plomberie Express", montant: 412300, reference: "FAC-2026-00212", utilisateur_nom: "Awono J-C", agence_id: "ag-1" },
  { id: "mv-4", date: "2026-05-08T10:20:00", session_id: "ses-1", type: "depense", mode: "especes", libelle: "Achat fournitures bureau", montant: -8500, utilisateur_nom: "Ngo Bissi", agence_id: "ag-1" },
  { id: "mv-5", date: "2026-05-08T11:45:00", session_id: "ses-1", type: "reglement_client", mode: "especes", libelle: "Règlement Mballa BTP — acompte", montant: 50000, reference: "REG-2026-0019", utilisateur_nom: "Awono J-C", agence_id: "ag-1" },
  { id: "mv-6", date: "2026-05-07T17:51:00", session_id: "ses-2", type: "vente", mode: "especes", libelle: "Vente FAC-2026-00211 — Comptoir", montant: 6800, reference: "FAC-2026-00211", utilisateur_nom: "Mbarga Eric", agence_id: "ag-1" },
];

export const mockReglements: Reglement[] = [
  { id: "reg-1", numero: "REG-2026-0019", client_id: "c-1", client_nom: "Entreprise Mballa BTP", facture_numero: "FAC-2026-00214", date: "2026-05-08T11:45:00", mode: "especes", montant: 50000, utilisateur_nom: "Awono J-C", agence_id: "ag-1", notes: "Acompte sur facture" },
  { id: "reg-2", numero: "REG-2026-0018", client_id: "c-3", client_nom: "Plomberie Express SARL", date: "2026-05-06T15:20:00", mode: "virement", montant: 200000, utilisateur_nom: "Awono J-C", agence_id: "ag-1" },
  { id: "reg-3", numero: "REG-2026-0017", client_id: "c-1", client_nom: "Entreprise Mballa BTP", date: "2026-05-04T10:10:00", mode: "mobile_money", montant: 75000, utilisateur_nom: "Mbarga Eric", agence_id: "ag-1" },
];

// ============= Stock =============

export const mockMouvementsStock: MouvementStock[] = [
  { id: "ms-1", date: "2026-05-08T09:14:00", produit_id: "p-7", produit_code: "ART-1007", produit_nom: "Tube PVC Ø32 (3m)", type: "sortie", quantite: -12, stock_avant: 60, stock_apres: 48, motif: "Vente FAC-2026-00214", reference: "FAC-2026-00214", utilisateur_nom: "Awono J-C", agence_id: "ag-1" },
  { id: "ms-2", date: "2026-05-06T08:35:00", produit_id: "p-1", produit_code: "ART-1001", produit_nom: "Marteau charpentier 500g", type: "entree", quantite: 50, stock_avant: 8, stock_apres: 58, motif: "Réception CMD-2026-0042", reference: "REC-2026-0028", utilisateur_nom: "Mbarga Eric", agence_id: "ag-1" },
  { id: "ms-3", date: "2026-05-06T08:36:00", produit_id: "p-2", produit_code: "ART-1002", produit_nom: "Tournevis cruciforme PH2", type: "entree", quantite: 60, stock_avant: 14, stock_apres: 74, motif: "Réception CMD-2026-0042", reference: "REC-2026-0028", utilisateur_nom: "Mbarga Eric", agence_id: "ag-1" },
  { id: "ms-4", date: "2026-05-05T16:20:00", produit_id: "p-15", produit_code: "ART-1015", produit_nom: "Ampoule LED 9W E27", type: "ajustement", quantite: -2, stock_avant: 33, stock_apres: 31, motif: "Casse rayon", utilisateur_nom: "Mbarga Eric", agence_id: "ag-1" },
  { id: "ms-5", date: "2026-05-04T11:00:00", produit_id: "p-11", produit_code: "ART-1011", produit_nom: "Câble électrique 2.5mm² (m)", type: "transfert_out", quantite: -100, stock_avant: 480, stock_apres: 380, motif: "Transfert vers YDE-02", reference: "TRF-2026-0008", utilisateur_nom: "Awono J-C", agence_id: "ag-1" },
  { id: "ms-6", date: "2026-05-04T14:30:00", produit_id: "p-11", produit_code: "ART-1011", produit_nom: "Câble électrique 2.5mm² (m)", type: "transfert_in", quantite: 100, stock_avant: 22, stock_apres: 122, motif: "Transfert depuis YDE-01", reference: "TRF-2026-0008", utilisateur_nom: "Ngo Bissi", agence_id: "ag-2" },
  { id: "ms-7", date: "2026-05-03T18:00:00", produit_id: "p-19", produit_code: "ART-1019", produit_nom: "Vis bois 4×40 (boîte 100)", type: "inventaire", quantite: -1, stock_avant: 25, stock_apres: 24, motif: "Inventaire tournant zone B", reference: "INV-2026-0014", utilisateur_nom: "Mbarga Eric", agence_id: "ag-1" },
];

export const mockTransferts: TransfertStock[] = [
  {
    id: "trf-1",
    numero: "TRF-2026-0008",
    agence_source_id: "ag-1",
    agence_dest_id: "ag-2",
    date_creation: "2026-05-04T09:30:00",
    date_envoi: "2026-05-04T11:00:00",
    date_reception: "2026-05-04T14:30:00",
    statut: "recu",
    utilisateur_nom: "Awono J-C",
    notes: "Réassort Mvog-Mbi",
    lignes: [
      { produit_id: "p-11", produit_code: "ART-1011", designation: "Câble électrique 2.5mm² (m)", quantite_demandee: 100, quantite_envoyee: 100, quantite_recue: 100 },
      { produit_id: "p-15", produit_code: "ART-1015", designation: "Ampoule LED 9W E27", quantite_demandee: 40, quantite_envoyee: 40, quantite_recue: 40 },
    ],
  },
  {
    id: "trf-2",
    numero: "TRF-2026-0009",
    agence_source_id: "ag-1",
    agence_dest_id: "ag-2",
    date_creation: "2026-05-07T10:15:00",
    date_envoi: "2026-05-07T16:00:00",
    statut: "en_transit",
    utilisateur_nom: "Awono J-C",
    lignes: [
      { produit_id: "p-7", produit_code: "ART-1007", designation: "Tube PVC Ø32 (3m)", quantite_demandee: 30, quantite_envoyee: 30, quantite_recue: 0 },
      { produit_id: "p-9", produit_code: "ART-1009", designation: "Robinet laiton 1/2\"", quantite_demandee: 20, quantite_envoyee: 18, quantite_recue: 0 },
    ],
  },
  {
    id: "trf-3",
    numero: "TRF-2026-0010",
    agence_source_id: "ag-1",
    agence_dest_id: "ag-2",
    date_creation: "2026-05-08T09:00:00",
    statut: "brouillon",
    utilisateur_nom: "Mbarga Eric",
    lignes: [
      { produit_id: "p-1", produit_code: "ART-1001", designation: "Marteau charpentier 500g", quantite_demandee: 10, quantite_envoyee: 0, quantite_recue: 0 },
    ],
  },
];

export const mockInventaires: Inventaire[] = [
  {
    id: "inv-1",
    numero: "INV-2026-0014",
    date_creation: "2026-05-03T08:00:00",
    date_cloture: "2026-05-03T18:30:00",
    type: "tournant",
    zone: "Zone B — Visserie",
    statut: "valide",
    utilisateur_nom: "Mbarga Eric",
    agence_id: "ag-1",
    lignes: [
      { produit_id: "p-19", produit_code: "ART-1019", designation: "Vis bois 4×40 (boîte 100)", stock_theorique: 25, stock_compte: 24, ecart: -1 },
      { produit_id: "p-20", produit_code: "ART-1020", designation: "Cheville Molly M5 (sachet)", stock_theorique: 42, stock_compte: 42, ecart: 0 },
      { produit_id: "p-21", produit_code: "ART-1021", designation: "Boulon M8×60 inox", stock_theorique: 18, stock_compte: 20, ecart: 2 },
    ],
  },
  {
    id: "inv-2",
    numero: "INV-2026-0015",
    date_creation: "2026-05-08T08:30:00",
    type: "tournant",
    zone: "Zone C — Plomberie",
    statut: "en_cours",
    utilisateur_nom: "Mbarga Eric",
    agence_id: "ag-1",
    lignes: [
      { produit_id: "p-7", produit_code: "ART-1007", designation: "Tube PVC Ø32 (3m)", stock_theorique: 48, stock_compte: null, ecart: 0 },
      { produit_id: "p-8", produit_code: "ART-1008", designation: "Coude PVC 90° Ø32", stock_theorique: 120, stock_compte: null, ecart: 0 },
      { produit_id: "p-9", produit_code: "ART-1009", designation: "Robinet laiton 1/2\"", stock_theorique: 35, stock_compte: null, ecart: 0 },
      { produit_id: "p-10", produit_code: "ART-1010", designation: "Joint silicone sanitaire", stock_theorique: 60, stock_compte: null, ecart: 0 },
    ],
  },
];