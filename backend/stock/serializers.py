from rest_framework import serializers
from .models import MouvementStock, TransfertStock, LigneTransfert, Inventaire, LigneInventaire


class MouvementStockSerializer(serializers.ModelSerializer):
    produit_nom  = serializers.CharField(source="produit.nom",  read_only=True)
    produit_code = serializers.CharField(source="produit.code", read_only=True)
    utilisateur_nom = serializers.CharField(source="utilisateur.nom", read_only=True)
    agence_id    = serializers.UUIDField(source="agence.id",    read_only=True)
    produit_id   = serializers.UUIDField(source="produit.id",   read_only=True)

    class Meta:
        model = MouvementStock
        fields = [
            "id", "date", "produit_id", "produit_code", "produit_nom",
            "type", "quantite", "stock_avant", "stock_apres",
            "motif", "reference", "utilisateur_nom", "agence_id",
        ]
        read_only_fields = ["id", "date", "stock_avant", "stock_apres", "agence_id", "produit_id", "produit_code", "produit_nom"]


class LigneTransfertSerializer(serializers.ModelSerializer):
    produit_code = serializers.CharField(source="produit.code", read_only=True)
    designation  = serializers.CharField(source="produit.nom",  read_only=True)
    produit_id   = serializers.UUIDField(source="produit.id",   read_only=True)

    class Meta:
        model = LigneTransfert
        fields = ["id", "produit", "produit_id", "produit_code", "designation",
                  "quantite_demandee", "quantite_envoyee", "quantite_recue"]


class TransfertStockSerializer(serializers.ModelSerializer):
    lignes = LigneTransfertSerializer(many=True)
    agence_source_id = serializers.UUIDField(source="agence_source.id", read_only=True)
    agence_dest_id   = serializers.UUIDField(source="agence_dest.id",   read_only=True)
    utilisateur_nom  = serializers.CharField(source="utilisateur.nom",  read_only=True)

    class Meta:
        model = TransfertStock
        fields = [
            "id", "numero", "agence_source", "agence_source_id",
            "agence_dest", "agence_dest_id",
            "date_creation", "date_envoi", "date_reception",
            "statut", "utilisateur_nom", "notes", "lignes",
        ]
        read_only_fields = ["id", "numero", "date_creation", "agence_source_id", "agence_dest_id"]

    def create(self, validated_data):
        lignes_data = validated_data.pop("lignes")
        count = TransfertStock.objects.count() + 1
        validated_data["numero"] = f"TRF-{count:04d}"
        transfert = TransfertStock.objects.create(**validated_data)
        for l in lignes_data:
            LigneTransfert.objects.create(transfert=transfert, **l)
        return transfert


class LigneInventaireSerializer(serializers.ModelSerializer):
    produit_code = serializers.CharField(source="produit.code", read_only=True)
    designation  = serializers.CharField(source="produit.nom",  read_only=True)
    produit_id   = serializers.UUIDField(source="produit.id",   read_only=True)
    ecart        = serializers.DecimalField(read_only=True, max_digits=12, decimal_places=3)

    class Meta:
        model = LigneInventaire
        fields = ["id", "produit", "produit_id", "produit_code", "designation",
                  "stock_theorique", "stock_compte", "ecart"]


class InventaireSerializer(serializers.ModelSerializer):
    lignes = LigneInventaireSerializer(many=True, read_only=True)
    utilisateur_nom = serializers.CharField(source="utilisateur.nom", read_only=True)
    agence_id = serializers.UUIDField(source="agence.id", read_only=True)

    class Meta:
        model = Inventaire
        fields = [
            "id", "numero", "date_creation", "date_cloture",
            "type", "zone", "statut", "utilisateur_nom", "agence", "agence_id", "lignes",
        ]
        read_only_fields = ["id", "numero", "date_creation", "agence_id"]
