from django.contrib import admin
from .models import MouvementStock, TransfertStock, Inventaire

@admin.register(MouvementStock)
class MouvementAdmin(admin.ModelAdmin):
    list_display = ["date","produit","type","quantite","stock_apres","agence"]
    list_filter = ["type","agence"]

@admin.register(TransfertStock)
class TransfertAdmin(admin.ModelAdmin):
    list_display = ["numero","agence_source","agence_dest","statut","date_creation"]

@admin.register(Inventaire)
class InventaireAdmin(admin.ModelAdmin):
    list_display = ["numero","type","statut","agence","date_creation"]
