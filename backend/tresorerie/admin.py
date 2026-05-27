from django.contrib import admin
from .models import SessionCaisse, MouvementCaisse, Reglement

@admin.register(SessionCaisse)
class SessionAdmin(admin.ModelAdmin):
    list_display = ["numero","utilisateur","agence","ouverture_at","statut","fond_initial","ecart"]

@admin.register(MouvementCaisse)
class MouvementAdmin(admin.ModelAdmin):
    list_display = ["date","type","mode","libelle","montant","agence"]

@admin.register(Reglement)
class ReglementAdmin(admin.ModelAdmin):
    list_display = ["numero","client","montant","mode","date"]
