from django.contrib import admin
from .models import CommandeAchat, Reception

@admin.register(CommandeAchat)
class CommandeAdmin(admin.ModelAdmin):
    list_display = ["numero","fournisseur","statut","total_ttc","agence","date_commande"]

@admin.register(Reception)
class ReceptionAdmin(admin.ModelAdmin):
    list_display = ["numero","commande","date_reception","agence"]
