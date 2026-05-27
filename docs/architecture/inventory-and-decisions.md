# Inventory and Architectural Decisions

## Existing baseline (before extensions)

- Backend apps already in production flow: `core`, `produits`, `stock`, `ventes`, `achats`, `tresorerie`, `rapports`.
- Current stock source of truth: `produits.Produit.stock_actuel` + movement journal `stock.MouvementStock`.
- Current sales source of truth: `ventes.Facture` + `ventes.LigneFacture`.
- Current customer balance logic was directly stored in `core.Client.solde_du`.

## Extension points selected

1. Keep `MouvementStock` as the only stock movement table (no parallel duplicate table).
2. Add multi-unit pricing domain in `produits`:
   - `ProductUnit`
   - `PricingRule`
3. Add append-only credit ledger and allocations in `core`:
   - `CreditLedgerEntry`
   - `CreditPaymentAllocation`
4. Add technical idempotency table for critical API retries:
   - `IdempotencyRequest`
5. Add immutable audit strategy:
   - `AuditLog` + DB trigger migration (no update/delete)
6. Clarify offline scope by configuration:
   - `offline_scope` parameter (`messaging_only` or `full_pos`)
7. Add WhatsApp compliance entities:
   - consent fields on `Client`
   - `WhatsAppTemplate`
   - `ScheduledWhatsAppMessage`

## Why this design

- Preserves compatibility with the existing data model while adding professional-grade controls.
- Centralizes sensitive accounting behavior in append-only ledgers.
- Enforces anti-duplication and anti-fraud constraints at database level for critical traces.
- Makes offline behavior explicit and configurable instead of implicit/ambiguous.
