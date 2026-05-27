from decimal import Decimal, ROUND_HALF_UP
from rest_framework import serializers
from .models import CommandeAchat, LigneAchat, Reception, LigneReception


def _get_tva_taux() -> Decimal:
    try:
        from core.models import ConfigParam
        return Decimal(str(ConfigParam.get("tva", "19.25"))) / Decimal("100")
    except Exception:
        return Decimal("0.1925")


class LigneAchatSerializer(serializers.ModelSerializer):
    produit_id = serializers.UUIDField(source="produit.id", read_only=True)

    class Meta:
        model  = LigneAchat
        fields = ["id", "produit", "produit_id", "designation",
                  "quantite", "quantite_recue", "prix_unitaire", "total_ht"]
        read_only_fields = ["id", "produit_id", "quantite_recue", "total_ht"]


class CommandeAchatSerializer(serializers.ModelSerializer):
    lignes          = LigneAchatSerializer(many=True)
    fournisseur_nom = serializers.CharField(source="fournisseur.nom", read_only=True)
    utilisateur_nom = serializers.CharField(source="utilisateur.nom", read_only=True)
    agence_id       = serializers.UUIDField(source="agence.id",       read_only=True)
    fournisseur_id  = serializers.UUIDField(source="fournisseur.id",  read_only=True)
    tva_taux        = serializers.SerializerMethodField()

    class Meta:
        model  = CommandeAchat
        fields = [
            "id", "numero", "fournisseur", "fournisseur_id", "fournisseur_nom",
            "date_commande", "date_livraison_prevue", "statut",
            "total_ht", "total_ttc", "tva_taux", "utilisateur_nom",
            "agence", "agence_id", "notes", "lignes",
        ]
        read_only_fields = [
            "id", "numero", "date_commande", "total_ht", "total_ttc", "tva_taux",
            "agence", "agence_id", "fournisseur_id", "utilisateur_nom",
        ]

    def get_tva_taux(self, obj):
        if obj.total_ht and obj.total_ht > 0:
            return float(
                ((obj.total_ttc - obj.total_ht) / obj.total_ht * 100).quantize(Decimal("0.01"))
            )
        return float(_get_tva_taux() * 100)

    def create(self, validated_data):
        from django.db import transaction
        lignes_data = validated_data.pop("lignes")
        count = CommandeAchat.objects.count() + 1
        validated_data["numero"] = f"CMD-{count:04d}"

        tva_taux = _get_tva_taux()

        with transaction.atomic():
            commande = CommandeAchat.objects.create(**validated_data)
            ht = Decimal("0")
            for l in lignes_data:
                l.setdefault("designation", l["produit"].nom)
                total_ht_l = (
                    Decimal(str(l["quantite"])) * Decimal(str(l["prix_unitaire"]))
                ).quantize(Decimal("1"), rounding=ROUND_HALF_UP)
                l["total_ht"] = total_ht_l
                ht += total_ht_l
                LigneAchat.objects.create(commande=commande, **l)

            # TTC = HT + HT × tva_taux (formule unifiée)
            tva    = (ht * tva_taux).quantize(Decimal("1"), rounding=ROUND_HALF_UP)
            commande.total_ht  = ht
            commande.total_ttc = ht + tva
            commande.save()

            # Mise à jour encours fournisseur (commande envoyée = dette potentielle)
            fournisseur = commande.fournisseur
            fournisseur.encours = fournisseur.encours + commande.total_ttc
            fournisseur.save(update_fields=["encours"])

        return commande


class LigneReceptionSerializer(serializers.ModelSerializer):
    produit_id = serializers.UUIDField(source="produit.id", read_only=True)

    class Meta:
        model  = LigneReception
        fields = ["id", "produit", "produit_id", "designation", "quantite"]


class ReceptionSerializer(serializers.ModelSerializer):
    lignes          = LigneReceptionSerializer(many=True)
    agence_id       = serializers.UUIDField(source="agence.id",       read_only=True)
    utilisateur_nom = serializers.CharField(source="utilisateur.nom", read_only=True)
    commande_numero = serializers.CharField(source="commande.numero", read_only=True)
    commande_id     = serializers.UUIDField(source="commande.id",     read_only=True)

    class Meta:
        model  = Reception
        fields = ["id", "numero", "commande", "commande_id", "commande_numero",
                  "date_reception", "utilisateur_nom", "agence", "agence_id", "lignes"]
        read_only_fields = ["id", "numero", "date_reception", "agence_id",
                            "agence", "commande_id", "commande_numero", "utilisateur_nom"]
