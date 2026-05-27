from django.contrib import admin
from .models import Facture, LigneFacture

class LigneInline(admin.TabularInline):
    model = LigneFacture
    extra = 0

@admin.register(Facture)
class FactureAdmin(admin.ModelAdmin):
    list_display = ["numero","type","statut","client_nom","total_ttc","mode_paiement","agence","date_facture"]
    list_filter = ["type","statut","mode_paiement","agence"]
    search_fields = ["numero","client_nom"]
    inlines = [LigneInline]
