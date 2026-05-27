from rest_framework import serializers
from .models import Produit, Categorie, ProductUnit, PricingRule
import uuid


class CategorieSerializer(serializers.ModelSerializer):
    class Meta:
        model  = Categorie
        fields = ["id", "nom"]


class CategorieField(serializers.Field):
    def to_representation(self, value):
        return value.nom

    def to_internal_value(self, data):
        s = str(data).strip()
        if not s:
            raise serializers.ValidationError("Catégorie obligatoire.")
        try:
            return Categorie.objects.get(pk=uuid.UUID(s))
        except (ValueError, Categorie.DoesNotExist):
            cat, _ = Categorie.objects.get_or_create(nom=s)
            return cat


class ProduitSerializer(serializers.ModelSerializer):
    categorie_nom  = serializers.CharField(source="categorie.nom", read_only=True)
    agence_id      = serializers.UUIDField(source="agence.id",     read_only=True)
    en_rupture     = serializers.BooleanField(read_only=True)
    stock_critique = serializers.BooleanField(read_only=True)
    categorie      = CategorieField()

    class Meta:
        model  = Produit
        fields = [
            "id", "code", "nom", "categorie", "categorie_nom",
            "unite", "prix_vente", "prix_achat", "tva",
            "stock_actuel", "stock_minimum", "emplacement",
            "agence", "agence_id", "actif", "en_rupture", "stock_critique",
        ]
        read_only_fields = [
            "id", "code", "stock_actuel", "agence", "agence_id",
            "en_rupture", "stock_critique",
        ]


class ProductUnitSerializer(serializers.ModelSerializer):
    produit_id = serializers.UUIDField(source="produit.id", read_only=True)

    class Meta:
        model = ProductUnit
        fields = [
            "id", "produit", "produit_id", "code", "libelle",
            "coefficient_stock", "prix_unitaire", "visible_caisse", "actif",
        ]


class PricingRuleSerializer(serializers.ModelSerializer):
    produit_id = serializers.UUIDField(source="produit.id", read_only=True)
    unite_vente_code = serializers.CharField(source="unite_vente.code", read_only=True)

    class Meta:
        model = PricingRule
        fields = [
            "id", "produit", "produit_id", "unite_vente", "unite_vente_code",
            "quantite_min", "prix_unitaire", "priorite", "actif",
        ]
