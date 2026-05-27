from rest_framework import serializers
from .models import (
    Agence,
    Utilisateur,
    Client,
    Fournisseur,
    PaiementFournisseur,
    PaiementClient,
    WhatsAppTemplate,
    ScheduledWhatsAppMessage,
    AuditLog,
)
from django.contrib.auth.password_validation import validate_password


class AgenceSerializer(serializers.ModelSerializer):
    class Meta:
        model  = Agence
        fields = ["id","code","nom","ville","telephone","adresse","actif"]


class UtilisateurSerializer(serializers.ModelSerializer):
    password  = serializers.CharField(write_only=True, required=False)
    agence_id = serializers.UUIDField(source="agence.id", read_only=True, allow_null=True)
    agence_nom = serializers.CharField(source="agence.nom", read_only=True, allow_null=True)

    class Meta:
        model  = Utilisateur
        fields = ["id","login","nom","role","agence","agence_id","agence_nom","actif","password","created_at"]
        read_only_fields = ["id","created_at","agence_id","agence_nom"]

    def create(self, validated_data):
        pwd  = validated_data.pop("password", None)
        user = Utilisateur(**validated_data)
        if pwd: user.set_password(pwd)
        user.save()
        return user

    def update(self, instance, validated_data):
        pwd = validated_data.pop("password", None)
        for k, v in validated_data.items(): setattr(instance, k, v)
        if pwd: instance.set_password(pwd)
        instance.save()
        return instance


class MeSerializer(serializers.ModelSerializer):
    agence_nom  = serializers.CharField(source="agence.nom",  read_only=True)
    agence_code = serializers.CharField(source="agence.code", read_only=True)
    agence      = serializers.UUIDField(source="agence.id",   read_only=True)

    class Meta:
        model  = Utilisateur
        fields = ["id","login","nom","role","agence","agence_nom","agence_code","actif"]


class ClientSerializer(serializers.ModelSerializer):
    agence_id = serializers.UUIDField(source="agence.id", read_only=True)

    class Meta:
        model  = Client
        fields = ["id","code","nom","telephone","email","adresse","categorie",
                  "plafond_credit","solde_du","points_fidelite","niveau_fidelite",
                  "whatsapp_opt_in","whatsapp_opt_in_at","whatsapp_opt_out_at","risque_credit",
                  "agence","agence_id","actif"]
        read_only_fields = ["id","code","solde_du","points_fidelite","niveau_fidelite",
                            "agence","agence_id","whatsapp_opt_in_at","whatsapp_opt_out_at"]


class PaiementFournisseurSerializer(serializers.ModelSerializer):
    utilisateur_nom = serializers.CharField(source="utilisateur.nom", read_only=True)
    agence_id       = serializers.UUIDField(source="agence.id",       read_only=True)
    fournisseur_id  = serializers.UUIDField(source="fournisseur.id",  read_only=True)

    class Meta:
        model  = PaiementFournisseur
        fields = ["id","numero","fournisseur","fournisseur_id","date","mode",
                  "montant","reference","notes","utilisateur_nom","agence_id"]
        read_only_fields = ["id","numero","date","agence_id","fournisseur_id","utilisateur_nom"]


class FournisseurSerializer(serializers.ModelSerializer):
    agence_id = serializers.UUIDField(source="agence.id", read_only=True)
    # Solde calculé : total réceptions - total paiements
    solde     = serializers.SerializerMethodField()

    class Meta:
        model  = Fournisseur
        fields = ["id","code","nom","contact","telephone","email","ville",
                  "delai_livraison_j","encours","solde","agence","agence_id","actif"]
        read_only_fields = ["id","code","encours","agence","agence_id"]

    def get_solde(self, obj):
        """Montant dû au fournisseur = total réceptions TTC - total paiements."""
        from achats.models import CommandeAchat
        from decimal import Decimal
        # Total des réceptions (commandes réceptionnées ou partielles)
        commandes = CommandeAchat.objects.filter(
            fournisseur=obj,
            statut__in=["receptionnee","partielle"]
        )
        total_receptions = sum(c.total_ttc for c in commandes)
        total_paiements  = sum(p.montant for p in obj.paiements.all())
        return float(total_receptions - total_paiements)


class PaiementClientSerializer(serializers.ModelSerializer):
    client_nom      = serializers.CharField(source="client.nom",      read_only=True)
    utilisateur_nom = serializers.CharField(source="utilisateur.nom", read_only=True)
    agence_id       = serializers.UUIDField(source="agence.id",       read_only=True)
    client_id       = serializers.UUIDField(source="client.id",       read_only=True)

    class Meta:
        model  = PaiementClient
        fields = [
            "id", "numero", "client", "client_id", "client_nom",
            "facture_numero", "date", "mode", "montant", "notes",
            "utilisateur_nom", "agence_id",
        ]
        read_only_fields = [
            "id", "numero", "date", "agence_id", "client_id", "utilisateur_nom",
        ]


class WhatsAppTemplateSerializer(serializers.ModelSerializer):
    class Meta:
        model = WhatsAppTemplate
        fields = ["id", "code", "type_template", "langue", "contenu", "actif", "created_at", "updated_at"]


class ScheduledWhatsAppMessageSerializer(serializers.ModelSerializer):
    client_nom = serializers.CharField(source="client.nom", read_only=True)
    template_code = serializers.CharField(source="template.code", read_only=True)

    class Meta:
        model = ScheduledWhatsAppMessage
        fields = [
            "id", "client", "client_nom", "template", "template_code",
            "payload", "canal", "statut", "tentative_count", "erreur",
            "planned_for", "sent_at", "created_at",
        ]


class AuditLogSerializer(serializers.ModelSerializer):
    utilisateur_nom = serializers.CharField(source="utilisateur.nom", read_only=True)

    class Meta:
        model = AuditLog
        fields = [
            "id", "action", "cible_type", "cible_id", "details",
            "request_id", "ip", "utilisateur", "utilisateur_nom", "agence", "created_at",
        ]
