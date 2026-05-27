from django.contrib import admin
from django.contrib.auth.admin import UserAdmin
from .models import (
    Agence,
    Utilisateur,
    Client,
    Fournisseur,
    CreditLedgerEntry,
    CreditPaymentAllocation,
    AuditLog,
    IdempotencyRequest,
    WhatsAppTemplate,
    ScheduledWhatsAppMessage,
)

@admin.register(Agence)
class AgenceAdmin(admin.ModelAdmin):
    list_display = ["code", "nom", "ville", "actif"]

@admin.register(Utilisateur)
class UtilisateurAdmin(UserAdmin):
    list_display = ["login", "nom", "role", "agence", "actif"]
    list_filter = ["role", "agence", "actif"]
    fieldsets = ((None, {"fields": ("login", "password")}), ("Infos", {"fields": ("nom", "role", "agence", "actif")}), ("Droits", {"fields": ("is_staff", "is_superuser", "groups", "user_permissions")}))
    add_fieldsets = ((None, {"fields": ("login", "nom", "role", "agence", "password1", "password2")}),)
    ordering = ["login"]

@admin.register(Client)
class ClientAdmin(admin.ModelAdmin):
    list_display = ["code", "nom", "categorie", "solde_du", "niveau_fidelite", "agence"]
    search_fields = ["nom", "code"]

@admin.register(Fournisseur)
class FournisseurAdmin(admin.ModelAdmin):
    list_display = ["code", "nom", "ville", "encours", "agence"]
    search_fields = ["nom", "code"]


@admin.register(CreditLedgerEntry)
class CreditLedgerEntryAdmin(admin.ModelAdmin):
    list_display = ["client", "type_entree", "montant", "solde_avant", "solde_apres", "created_at"]
    search_fields = ["client__nom", "reference"]
    list_filter = ["type_entree", "agence"]


@admin.register(CreditPaymentAllocation)
class CreditPaymentAllocationAdmin(admin.ModelAdmin):
    list_display = ["paiement", "facture_numero", "montant_alloue", "created_at"]
    search_fields = ["paiement__numero", "facture_numero"]


@admin.register(AuditLog)
class AuditLogAdmin(admin.ModelAdmin):
    list_display = ["action", "cible_type", "cible_id", "utilisateur", "created_at"]
    search_fields = ["cible_id", "request_id"]
    list_filter = ["action", "agence"]


@admin.register(IdempotencyRequest)
class IdempotencyRequestAdmin(admin.ModelAdmin):
    list_display = ["cle", "endpoint", "agence", "statut_http", "created_at"]
    search_fields = ["cle", "endpoint"]


@admin.register(WhatsAppTemplate)
class WhatsAppTemplateAdmin(admin.ModelAdmin):
    list_display = ["code", "type_template", "langue", "actif", "updated_at"]
    list_filter = ["type_template", "actif"]


@admin.register(ScheduledWhatsAppMessage)
class ScheduledWhatsAppMessageAdmin(admin.ModelAdmin):
    list_display = ["client", "template", "statut", "planned_for", "sent_at"]
    list_filter = ["statut", "canal"]
