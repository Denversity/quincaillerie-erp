from decimal import Decimal

from django.db import transaction

from core.models import CreditLedgerEntry, CreditPaymentAllocation


def record_credit_entry(*, client, amount: Decimal, entry_type: str, utilisateur, agence, reference="", note=""):
    solde_avant = client.solde_du
    solde_apres = solde_avant + amount
    client.solde_du = solde_apres
    client.save(update_fields=["solde_du"])
    return CreditLedgerEntry.objects.create(
        client=client,
        type_entree=entry_type,
        montant=amount,
        solde_avant=solde_avant,
        solde_apres=solde_apres,
        reference=reference,
        note=note,
        utilisateur=utilisateur,
        agence=agence,
    )


def allocate_payment_fifo(*, paiement, factures):
    """
    Ventile un paiement sur une liste de factures triees par anciennete.
    Chaque facture doit exposer numero et total_ttc.
    """
    budget = Decimal(str(paiement.montant))
    allocations = []
    for facture in factures:
        if budget <= 0:
            break
        restant = Decimal(str(facture.total_ttc))
        if restant <= 0:
            continue
        montant_alloue = min(budget, restant)
        allocations.append(
            CreditPaymentAllocation(
                paiement=paiement,
                facture_numero=facture.numero,
                montant_alloue=montant_alloue,
            )
        )
        budget -= montant_alloue
    if allocations:
        CreditPaymentAllocation.objects.bulk_create(allocations)
    return allocations


@transaction.atomic
def apply_credit_payment(*, client, paiement, utilisateur, agence, note=""):
    # Paiement diminue la dette client, d'ou montant negatif dans le ledger.
    return record_credit_entry(
        client=client,
        amount=-Decimal(str(paiement.montant)),
        entry_type="paiement",
        utilisateur=utilisateur,
        agence=agence,
        reference=paiement.numero,
        note=note,
    )
