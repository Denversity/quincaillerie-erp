from django.db import models
import uuid
from core.models import Agence, Utilisateur, Client
from produits.models import Produit

TYPE_FAC = [("vente","Vente"),("avoir","Avoir"),("devis","Devis")]
STATUT_FAC = [("brouillon","Brouillon"),("validee","Validée"),("annulee","Annulée")]
MODE_PAI = [("especes","Espèces"),("mobile_money","Mobile Money"),("virement","Virement"),("credit","Crédit"),("cheque","Chèque")]

class Facture(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    numero = models.CharField(max_length=30, unique=True)
    type = models.CharField(max_length=10, choices=TYPE_FAC, default="vente")
    statut = models.CharField(max_length=15, choices=STATUT_FAC, default="brouillon")
    client = models.ForeignKey(Client, on_delete=models.PROTECT, null=True, blank=True, related_name="factures")
    client_nom = models.CharField(max_length=150, blank=True)  # dénormalisé pour comptoir
    utilisateur = models.ForeignKey(Utilisateur, on_delete=models.PROTECT, related_name="factures")
    date_facture = models.DateTimeField(auto_now_add=True)
    total_ht = models.DecimalField(max_digits=14, decimal_places=0, default=0)
    total_tva = models.DecimalField(max_digits=14, decimal_places=0, default=0)
    total_ttc = models.DecimalField(max_digits=14, decimal_places=0, default=0)
    mode_paiement = models.CharField(max_length=20, choices=MODE_PAI, default="especes")
    agence = models.ForeignKey(Agence, on_delete=models.PROTECT, related_name="factures")
    notes = models.TextField(blank=True)

    class Meta:
        ordering = ["-date_facture"]

    def __str__(self): return self.numero

class LigneFacture(models.Model):
    facture = models.ForeignKey(Facture, on_delete=models.CASCADE, related_name="lignes")
    produit = models.ForeignKey(Produit, on_delete=models.PROTECT)
    designation = models.CharField(max_length=200)
    quantite = models.DecimalField(max_digits=12, decimal_places=3)
    prix_unitaire = models.DecimalField(max_digits=12, decimal_places=0)
    remise = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    total_ht = models.DecimalField(max_digits=14, decimal_places=0)

    def save(self, *args, **kwargs):
        self.total_ht = round(float(self.quantite) * float(self.prix_unitaire) * (1 - float(self.remise)/100))
        super().save(*args, **kwargs)
