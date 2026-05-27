from django.db import models
import uuid
from core.models import Agence, Utilisateur
from produits.models import Produit

TYPE_MVT = [("entree","Entrée"),("sortie","Sortie"),("ajustement","Ajustement"),
            ("transfert_out","Transfert sortant"),("transfert_in","Transfert entrant"),
            ("inventaire","Inventaire"),("retour","Retour"),("reservation","Reservation")]

class MouvementStock(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    date = models.DateTimeField(auto_now_add=True)
    produit = models.ForeignKey(Produit, on_delete=models.PROTECT, related_name="mouvements")
    type = models.CharField(max_length=20, choices=TYPE_MVT)
    quantite = models.DecimalField(max_digits=12, decimal_places=3)  # signé : + entrée, - sortie
    stock_avant = models.DecimalField(max_digits=12, decimal_places=3)
    stock_apres = models.DecimalField(max_digits=12, decimal_places=3)
    motif = models.CharField(max_length=200)
    reference = models.CharField(max_length=60, blank=True)
    utilisateur = models.ForeignKey(Utilisateur, on_delete=models.PROTECT)
    agence = models.ForeignKey(Agence, on_delete=models.PROTECT, related_name="mouvements_stock")

    class Meta:
        ordering = ["-date"]

STATUT_TRANSFERT = [("brouillon","Brouillon"),("en_transit","En transit"),
                    ("recu_partiel","Reçu partiel"),("recu","Reçu"),("annule","Annulé")]

class TransfertStock(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    numero = models.CharField(max_length=30, unique=True)
    agence_source = models.ForeignKey(Agence, on_delete=models.PROTECT, related_name="transferts_sortants")
    agence_dest = models.ForeignKey(Agence, on_delete=models.PROTECT, related_name="transferts_entrants")
    date_creation = models.DateTimeField(auto_now_add=True)
    date_envoi = models.DateTimeField(null=True, blank=True)
    date_reception = models.DateTimeField(null=True, blank=True)
    statut = models.CharField(max_length=20, choices=STATUT_TRANSFERT, default="brouillon")
    utilisateur = models.ForeignKey(Utilisateur, on_delete=models.PROTECT)
    notes = models.TextField(blank=True)

    class Meta:
        ordering = ["-date_creation"]

class LigneTransfert(models.Model):
    transfert = models.ForeignKey(TransfertStock, on_delete=models.CASCADE, related_name="lignes")
    produit = models.ForeignKey(Produit, on_delete=models.PROTECT)
    quantite_demandee = models.DecimalField(max_digits=12, decimal_places=3)
    quantite_envoyee = models.DecimalField(max_digits=12, decimal_places=3, default=0)
    quantite_recue = models.DecimalField(max_digits=12, decimal_places=3, default=0)

STATUT_INV = [("en_cours","En cours"),("valide","Validé"),("annule","Annulé")]
TYPE_INV = [("tournant","Tournant"),("general","Général")]

class Inventaire(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    numero = models.CharField(max_length=30, unique=True)
    date_creation = models.DateTimeField(auto_now_add=True)
    date_cloture = models.DateTimeField(null=True, blank=True)
    type = models.CharField(max_length=20, choices=TYPE_INV, default="tournant")
    zone = models.CharField(max_length=50, blank=True)
    statut = models.CharField(max_length=20, choices=STATUT_INV, default="en_cours")
    utilisateur = models.ForeignKey(Utilisateur, on_delete=models.PROTECT)
    agence = models.ForeignKey(Agence, on_delete=models.PROTECT, related_name="inventaires")

    class Meta:
        ordering = ["-date_creation"]

class LigneInventaire(models.Model):
    inventaire = models.ForeignKey(Inventaire, on_delete=models.CASCADE, related_name="lignes")
    produit = models.ForeignKey(Produit, on_delete=models.PROTECT)
    stock_theorique = models.DecimalField(max_digits=12, decimal_places=3)
    stock_compte = models.DecimalField(max_digits=12, decimal_places=3, null=True, blank=True)

    @property
    def ecart(self):
        if self.stock_compte is None: return None
        return self.stock_compte - self.stock_theorique
