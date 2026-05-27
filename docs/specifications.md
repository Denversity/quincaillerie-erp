# ERP Quincaillerie — Spécifications Fonctionnelles Avancées

## Contexte du projet

Le projet est un ERP de gestion de quincaillerie développé avec :

- Frontend : React
- Backend : Django + Django REST Framework
- Base de données : PostgreSQL

Le logiciel est déjà fonctionnel mais doit évoluer vers une solution professionnelle adaptée au marché africain et particulièrement au secteur des quincailleries et fournisseurs BTP.

L’objectif est d’implémenter les modules et améliorations décrits ci-dessous avec :
- une architecture maintenable,
- une forte cohérence métier,
- une excellente traçabilité,
- une bonne UX,
- et une compatibilité avec un environnement à connectivité limitée.

---

# Contraintes Globales d’Architecture

## Principes obligatoires

- Respect strict des principes SOLID
- Backend structuré en :
  - models
  - services
  - serializers
  - permissions
  - validators
  - repositories si nécessaire
- Frontend modulaire :
  - pages
  - reusable components
  - hooks
  - api services
  - state management propre
- Toutes les permissions doivent être vérifiées côté serveur
- Audit trail non modifiable
- Aucune régression sur les fonctionnalités existantes
- Toute logique métier complexe doit être centralisée dans des services métier
- Toutes les opérations critiques doivent être transactionnelles

---

# 1. Gestion des unités de vente multiformat

## Objectif métier

Permettre à un même produit d’être :
- stocké dans une unité de référence unique,
- vendu dans plusieurs unités différentes,
- tout en conservant une cohérence parfaite du stock.

## Règle fondamentale

Le stock est TOUJOURS décrémenté dans l’unité de stock.

Toutes les autres unités sont uniquement des représentations commerciales.

## Exemples

### Fil électrique
- unité stock : mètre
- couronne : 100 mètres
- bobine : 500 mètres

### Carreaux
- unité stock : pièce
- boîte : 12 pièces
- m² : 9 pièces

---

## Fonctionnalités attendues

### Gestion des unités de vente

Chaque produit doit pouvoir avoir :
- une unité de stock unique,
- plusieurs unités de vente,
- un coefficient de conversion,
- un prix propre optionnel,
- une visibilité caisse configurable.

---

## Gestion des prix

Supporter :
- prix par unité,
- prix dégressifs par quantité,
- prix spécifiques selon unité.

---

## Cas particuliers

### Vente à la coupe
Exemple :
- câble vendu au mètre,
- grillage,
- etc.

La quantité doit être librement saisissable.

---

## Retours produits

Lors d’un retour :
- le stock doit être recrédité dans l’unité de stock,
- jamais dans l’unité commerciale.

---

## Contrôle des reliquats

Le système doit empêcher :
- les ventes impossibles,
- les conversions incohérentes.

---

## Besoins techniques

### Backend
Créer :
- ProductUnit
- UnitConversion
- PricingRule
- StockMovement

### Contraintes
- conversions transactionnelles,
- validation stricte,
- cohérence stock.

---

# 2. Gestion du crédit client et fidélité

# 2.1 Gestion du crédit client

## Objectif

Digitaliser la gestion des ardoises clients.

---

## Fonctionnalités

### Crédit client
Chaque client possède :
- plafond de crédit,
- solde courant,
- historique des créances,
- statut de risque.

---

### Paiements partiels

Support obligatoire :
- remboursement partiel,
- recalcul automatique du solde,
- ventilation des remboursements.

---

### Blocage automatique

Empêcher les ventes à crédit si :
- plafond dépassé,
- sauf validation PIN gérant.

---

### Relances WhatsApp

Messages automatiques :
- J+7
- J+15
- J+30

Messages personnalisés.

---

### Tableau de bord créances

Afficher :
- dettes par client,
- ancienneté,
- clients à risque.

---

# 2.2 Programme de fidélité

## Fonctionnalités

### Accumulation de points
Paramètres configurables :
- ratio achat → points,
- conversion points → réduction.

---

### Ticket de caisse

Afficher :
- points actuels,
- progression vers récompense.

---

### Notifications mensuelles

Envoi WhatsApp automatique :
- rappel points,
- incitation achat.

---

# 3. Gestion des devis et bons de commande BTP

## Workflow

Devis →
Envoi WhatsApp →
Acceptation →
Bon de commande →
Préparation →
Livraison

---

## États du devis

- brouillon
- envoyé
- accepté
- refusé
- converti

---

## Fonctionnalités

### Génération PDF
Le PDF doit :
- être lisible sur mobile,
- contenir logo,
- numéro unique,
- coordonnées.

---

### Conversion atomique

Lors de la validation :
- réservation stock,
- création préparation,
- génération commande.

Transaction obligatoire.

---

### Gestion des ruptures

Alerte immédiate si :
- stock insuffisant,
- unité incompatible.

---

# 4. Suggestion automatique de réapprovisionnement

## Objectif

Automatiser les suggestions de commande fournisseur.

---

## Calculs attendus

Utiliser :
- consommation moyenne,
- délai fournisseur,
- stock sécurité,
- minimum commande.

---

## Flux attendu

Calcul nocturne →
Liste suggestions →
Validation gérant →
Génération commande fournisseur

---

## Données affichées

- stock actuel,
- vitesse consommation,
- jours restants,
- quantité suggérée,
- fournisseur principal.

---

## Paramètres configurables

Par produit/fournisseur :
- délai approvisionnement,
- stock sécurité,
- minimum commande.

---

## Technique

Implémentation via :
- Celery Beat
- ou cron Django.

---

# 5. Gestion des retours et garanties

## Types de retours

### Retour commercial
Produit intact.

### Défaut produit
Produit défectueux.

### Garantie fournisseur
Réclamation SAV fournisseur.

### Erreur livraison
Erreur quincaillerie.

---

## Données obligatoires

Chaque retour doit enregistrer :
- vente origine,
- motif,
- état produit,
- décision prise,
- responsable validation.

---

## Traitements possibles

- remboursement cash,
- avoir,
- échange,
- retour fournisseur.

---

## Gestion des avoirs

Un avoir :
- est une dette,
- doit être tracé comptablement,
- doit être réutilisable.

---

## Gestion fournisseur

Créer automatiquement :
- dossier réclamation,
- suivi réponse fournisseur,
- alertes retard SAV.

---

## Règles critiques

### Stock
Les retours doivent générer :
- des mouvements typés "retour".

### Comptabilité
Les avoirs doivent être :
- liés aux ventes futures,
- correctement compensés.

---

# 6. Gestion des rôles et permissions

## Architecture

Approche hybride :
- rôles prédéfinis,
- permissions ajustables.

---

## Rôles principaux

### Caissier
Peut :
- vendre,
- encaisser,
- imprimer ticket.

Ne peut pas :
- modifier prix,
- annuler vente seul,
- voir marges.

---

### Magasinier
Peut :
- gérer stock,
- réceptionner marchandises.

Ne peut pas :
- voir prix achat,
- gérer ventes.

---

### Gérant
Peut :
- valider remises,
- voir rapports,
- superviser opérations.

---

### Propriétaire
Accès total :
- finances,
- utilisateurs,
- statistiques globales.

---

## PIN supervision

Supporter :
- validation ponctuelle,
- sans changement de session.

---

## Audit trail

Obligatoire pour :
- annulations,
- remises,
- validations sensibles,
- connexions.

Audit non modifiable.

---

## Règles critiques

### Jamais supprimer utilisateur
Uniquement désactivation.

### Permissions backend obligatoires
Jamais uniquement frontend.

---

# 7. Rapport hebdomadaire WhatsApp

## Objectif

Envoyer automatiquement au propriétaire :
- un résumé hebdomadaire,
- court,
- actionnable.

---

## Données incluses

- chiffre d’affaires,
- évolution semaine précédente,
- nombre ventes,
- top produits,
- alertes critiques,
- solde caisse.

---

## Contraintes

Le message doit :
- rester < 600 caractères,
- être lisible rapidement,
- utiliser formatage WhatsApp.

---

## Architecture

### Calculateur
Agrégation données.

### Formateur
Construction message.

### Envoyeur
Intégration WhatsApp API.

---

## Gestion hors-ligne

Le système doit :
- stocker localement,
- synchroniser quand internet revient.

---

# Exigences Techniques Globales

## Backend

Utiliser :
- Django REST Framework
- services métier
- transactions DB
- permissions DRF
- validations robustes

---

## Frontend

Utiliser :
- composants réutilisables
- architecture modulaire
- gestion d’état propre
- UX responsive

---

## Base de données

Optimiser :
- index,
- relations,
- performances,
- intégrité référentielle.

---

# Exigences de Maintenabilité

Le projet doit être :
- extensible,
- documenté,
- testable,
- robuste,
- prêt pour production réelle.

---

# Exigences de Sécurité

Obligatoire :
- permissions serveur,
- audit trail,
- validation stricte,
- protection fraude interne,
- journalisation des actions critiques.

---

# Exigences d’Analyse Avant Développement

Avant toute implémentation :
1. analyser l’architecture existante,
2. identifier les impacts,
3. détecter les régressions potentielles,
4. proposer une stratégie,
5. puis seulement coder.

---

# Priorités du Projet

Ordre de priorité :
1. stabilité,
2. cohérence métier,
3. maintenabilité,
4. sécurité,
5. performance,
6. UX/UI.