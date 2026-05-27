from decimal import Decimal, ROUND_HALF_UP
from rest_framework import serializers
from .models import Facture, LigneFacture
from produits.models import Produit
import uuid as uuid_lib


def _get_tva_taux() -> Decimal:
    """Lit la TVA depuis ConfigParam. Valeur de secours : 19.25%."""
    try:
        from core.models import ConfigParam
        return Decimal(str(ConfigParam.get("tva", "19.25"))) / Decimal("100")
    except Exception:
        return Decimal("0.1925")


def _calcul_ttc(ht: Decimal, tva_taux: Decimal) -> tuple[Decimal, Decimal]:
    """
    TTC = HT + HT * tva_taux  (arrondi au FCFA entier)
    Retourne (total_tva, total_ttc)
    """
    tva = (ht * tva_taux).quantize(Decimal("1"), rounding=ROUND_HALF_UP)
    ttc = ht + tva
    return tva, ttc


def _mise_a_jour_client(client, montant_ttc: Decimal, mode_paiement: str):
    """
    Met à jour le compte client après une vente validée :
    - Vente à crédit → solde_du augmente
    - Vente comptant → points de fidélité calculés sur le TTC
    - Niveau de fidélité recalculé à chaque fois
    """
    pts = int(montant_ttc // Decimal("1000"))   # 1 point par tranche de 1 000 FCFA
    client.points_fidelite += pts

    if mode_paiement == "credit":
        from core.services.credit_service import record_credit_entry
        ledger_user = getattr(client, "_ledger_user", None)
        if ledger_user is not None:
            record_credit_entry(
                client=client,
                amount=montant_ttc,
                entry_type="vente_credit",
                utilisateur=ledger_user,
                agence=client.agence,
                reference="VENTE",
                note="Vente a credit",
            )
        else:
            client.solde_du += montant_ttc

    client.mettre_a_jour_niveau()
    if mode_paiement == "credit":
        client.save(update_fields=["points_fidelite", "niveau_fidelite"])
    else:
        client.save(update_fields=["points_fidelite", "niveau_fidelite", "solde_du"])


class LigneFactureReadSerializer(serializers.ModelSerializer):
    produit_id = serializers.UUIDField(source="produit.id", read_only=True)

    class Meta:
        model  = LigneFacture
        fields = ["produit_id", "designation", "quantite",
                  "prix_unitaire", "remise", "total_ht"]


class FactureReadSerializer(serializers.ModelSerializer):
    lignes          = LigneFactureReadSerializer(many=True, read_only=True)
    utilisateur_nom = serializers.CharField(source="utilisateur.nom", read_only=True)
    agence_id       = serializers.UUIDField(source="agence.id", read_only=True)
    client_id       = serializers.UUIDField(source="client.id", read_only=True, allow_null=True)
    tva_taux        = serializers.SerializerMethodField()

    class Meta:
        model  = Facture
        fields = ["id", "numero", "type", "statut", "client_id", "client_nom",
                  "utilisateur_nom", "date_facture", "total_ht", "total_tva",
                  "total_ttc", "tva_taux", "mode_paiement", "agence_id", "notes", "lignes"]

    def get_tva_taux(self, obj):
        """Retourne le taux TVA réellement appliqué à cette facture."""
        if obj.total_ht and obj.total_ht > 0:
            return float(
                (obj.total_tva / obj.total_ht * 100).quantize(Decimal("0.01"))
            )
        return float(_get_tva_taux() * 100)


class FactureWriteSerializer(serializers.Serializer):
    """Création de facture — accepte produit_id dans les lignes."""
    type          = serializers.ChoiceField(choices=["vente", "avoir", "devis"], default="vente")
    statut        = serializers.ChoiceField(choices=["brouillon", "validee", "annulee"], default="validee")
    client        = serializers.UUIDField(required=False, allow_null=True)   # ← UUID client (optionnel)
    client_nom    = serializers.CharField(max_length=150, required=False, default="Comptoir", allow_blank=True)
    mode_paiement = serializers.ChoiceField(
        choices=["especes", "mobile_money", "virement", "credit", "cheque"],
        default="especes"
    )
    notes  = serializers.CharField(required=False, default="", allow_blank=True)
    lignes = serializers.ListField(child=serializers.DictField(), min_length=1)

    def create(self, validated_data):
        from django.db import transaction
        from django.utils import timezone
        from stock.views import creer_mouvement
        from core.models import Client

        lignes_raw    = validated_data.pop("lignes")
        utilisateur   = validated_data.pop("utilisateur")
        agence        = validated_data.pop("agence")
        client_uuid   = validated_data.pop("client", None)

        # Résolution du client
        client_obj = None
        if client_uuid:
            try:
                client_obj = Client.objects.get(pk=client_uuid)
                if not validated_data.get("client_nom") or validated_data["client_nom"] == "Comptoir":
                    validated_data["client_nom"] = client_obj.nom
            except Client.DoesNotExist:
                pass

        an     = timezone.now().year
        count  = Facture.objects.filter(date_facture__year=an).count() + 1
        numero = f"FAC-{an}-{count:05d}"

        tva_taux = _get_tva_taux()

        with transaction.atomic():
            facture = Facture.objects.create(
                numero=numero,
                utilisateur=utilisateur,
                agence=agence,
                client=client_obj,
                **validated_data,
            )

            ht = Decimal("0")
            for l in lignes_raw:
                pid = l.get("produit_id") or l.get("produit")
                try:
                    produit = Produit.objects.get(pk=uuid_lib.UUID(str(pid)))
                except (Produit.DoesNotExist, ValueError, AttributeError):
                    raise serializers.ValidationError(f"Produit '{pid}' introuvable.")

                qte         = Decimal(str(l.get("quantite", 1)))
                pu          = Decimal(str(l.get("prix_unitaire", produit.prix_vente)))
                remise      = Decimal(str(l.get("remise", 0)))
                total_ht_l  = (qte * pu * (1 - remise / 100)).quantize(Decimal("1"), rounding=ROUND_HALF_UP)
                designation = l.get("designation") or produit.nom

                LigneFacture.objects.create(
                    facture=facture, produit=produit,
                    designation=designation,
                    quantite=qte, prix_unitaire=pu,
                    remise=remise, total_ht=total_ht_l,
                )
                ht += total_ht_l

                if facture.statut == "validee":
                    creer_mouvement(
                        produit, "sortie", -float(qte),
                        f"Vente {facture.numero}",
                        utilisateur, agence, facture.numero,
                    )

            # Calcul TTC unifié : TTC = HT + HT × tva_taux
            total_tva, total_ttc = _calcul_ttc(ht, tva_taux)
            facture.total_ht  = ht
            facture.total_tva = total_tva
            facture.total_ttc = total_ttc
            facture.save()

            # Mise à jour compte client (fidélité + solde_du si crédit)
            if client_obj and facture.statut == "validee":
                client_obj._ledger_user = utilisateur
                _mise_a_jour_client(client_obj, total_ttc, facture.mode_paiement)

        return facture
