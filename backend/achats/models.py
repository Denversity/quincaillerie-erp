from django.db import models
import uuid
from core.models import Agence, Utilisateur, Fournisseur
from produits.models import Produit

STATUT_CMD = [("brouillon","Brouillon"),("envoyee","Envoyée"),("partielle","Partielle"),("receptionnee","Réceptionnée"),("annulee","Annulée")]

class CommandeAchat(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    numero = models.CharField(max_length=30, unique=True)
    fournisseur = models.ForeignKey(Fournisseur, on_delete=models.PROTECT, related_name="commandes")
    date_commande = models.DateTimeField(auto_now_add=True)
    date_livraison_prevue = models.DateField(null=True, blank=True)
    statut = models.CharField(max_length=20, choices=STATUT_CMD, default="brouillon")
    total_ht = models.DecimalField(max_digits=14, decimal_places=0, default=0)
    total_ttc = models.DecimalField(max_digits=14, decimal_places=0, default=0)
    utilisateur = models.ForeignKey(Utilisateur, on_delete=models.PROTECT)
    agence = models.ForeignKey(Agence, on_delete=models.PROTECT, related_name="commandes_achat")
    notes = models.TextField(blank=True)

    class Meta:
        ordering = ["-date_commande"]

class LigneAchat(models.Model):
    commande = models.ForeignKey(CommandeAchat, on_delete=models.CASCADE, related_name="lignes")
    produit = models.ForeignKey(Produit, on_delete=models.PROTECT)
    designation = models.CharField(max_length=200)
    quantite = models.DecimalField(max_digits=12, decimal_places=3)
    quantite_recue = models.DecimalField(max_digits=12, decimal_places=3, default=0)
    prix_unitaire = models.DecimalField(max_digits=12, decimal_places=0)
    total_ht = models.DecimalField(max_digits=14, decimal_places=0, default=0)

class Reception(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    numero = models.CharField(max_length=30, unique=True)
    commande = models.ForeignKey(CommandeAchat, on_delete=models.PROTECT, related_name="receptions")
    date_reception = models.DateTimeField(auto_now_add=True)
    utilisateur = models.ForeignKey(Utilisateur, on_delete=models.PROTECT)
    agence = models.ForeignKey(Agence, on_delete=models.PROTECT)

    class Meta:
        ordering = ["-date_reception"]

class LigneReception(models.Model):
    reception = models.ForeignKey(Reception, on_delete=models.CASCADE, related_name="lignes")
    produit = models.ForeignKey(Produit, on_delete=models.PROTECT)
    designation = models.CharField(max_length=200)
    quantite = models.DecimalField(max_digits=12, decimal_places=3)
