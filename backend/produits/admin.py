from django.contrib import admin
from .models import Produit, Categorie, ProductUnit, PricingRule

@admin.register(Categorie)
class CategorieAdmin(admin.ModelAdmin):
    list_display = ["nom"]

@admin.register(Produit)
class ProduitAdmin(admin.ModelAdmin):
    list_display = ["code", "nom", "categorie", "prix_vente", "stock_actuel", "stock_minimum", "agence", "actif"]
    list_filter = ["categorie", "agence", "actif"]
    search_fields = ["nom", "code"]


@admin.register(ProductUnit)
class ProductUnitAdmin(admin.ModelAdmin):
    list_display = ["produit", "code", "libelle", "coefficient_stock", "prix_unitaire", "visible_caisse", "actif"]
    list_filter = ["visible_caisse", "actif"]
    search_fields = ["produit__nom", "produit__code", "code", "libelle"]


@admin.register(PricingRule)
class PricingRuleAdmin(admin.ModelAdmin):
    list_display = ["produit", "unite_vente", "quantite_min", "prix_unitaire", "priorite", "actif"]
    list_filter = ["actif"]
