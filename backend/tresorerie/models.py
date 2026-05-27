from django.db import models
import uuid
from core.models import Agence, Utilisateur, Client

MODE_PAI = [("especes","Espèces"),("mobile_money","Mobile Money"),("virement","Virement"),("cheque","Chèque"),("credit","Crédit")]
TYPE_MVT = [("vente","Vente"),("reglement_client","Règlement client"),("achat","Achat"),("depense","Dépense"),("apport","Apport"),("retrait","Retrait"),("transfert","Transfert")]

class SessionCaisse(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    numero = models.CharField(max_length=30, unique=True)
    utilisateur = models.ForeignKey(Utilisateur, on_delete=models.PROTECT)
    agence = models.ForeignKey(Agence, on_delete=models.PROTECT, related_name="sessions_caisse")
    ouverture_at = models.DateTimeField(auto_now_add=True)
    fermeture_at = models.DateTimeField(null=True, blank=True)
    fond_initial = models.DecimalField(max_digits=12, decimal_places=0, default=0)
    fond_compte = models.DecimalField(max_digits=12, decimal_places=0, null=True, blank=True)
    total_especes = models.DecimalField(max_digits=12, decimal_places=0, default=0)
    total_mobile = models.DecimalField(max_digits=12, decimal_places=0, default=0)
    total_virement = models.DecimalField(max_digits=12, decimal_places=0, default=0)
    total_cheque = models.DecimalField(max_digits=12, decimal_places=0, default=0)
    ecart = models.DecimalField(max_digits=12, decimal_places=0, null=True, blank=True)
    motif_ecart = models.TextField(blank=True, default="")
    statut = models.CharField(max_length=10, choices=[("ouverte","Ouverte"),("fermee","Fermée")], default="ouverte")

    class Meta:
        ordering = ["-ouverture_at"]

class MouvementCaisse(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    date = models.DateTimeField(auto_now_add=True)
    session = models.ForeignKey(SessionCaisse, on_delete=models.PROTECT, null=True, blank=True, related_name="mouvements")
    type = models.CharField(max_length=25, choices=TYPE_MVT)
    mode = models.CharField(max_length=20, choices=MODE_PAI)
    libelle = models.CharField(max_length=200)
    montant = models.DecimalField(max_digits=12, decimal_places=0)  # positif=entrée, négatif=sortie
    reference = models.CharField(max_length=60, blank=True)
    utilisateur = models.ForeignKey(Utilisateur, on_delete=models.PROTECT)
    agence = models.ForeignKey(Agence, on_delete=models.PROTECT, related_name="mouvements_caisse")

    class Meta:
        ordering = ["-date"]

class Reglement(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    numero = models.CharField(max_length=30, unique=True)
    client = models.ForeignKey(Client, on_delete=models.PROTECT, related_name="reglements")
    facture_numero = models.CharField(max_length=30, blank=True)
    date = models.DateTimeField(auto_now_add=True)
    mode = models.CharField(max_length=20, choices=MODE_PAI)
    montant = models.DecimalField(max_digits=12, decimal_places=0)
    utilisateur = models.ForeignKey(Utilisateur, on_delete=models.PROTECT)
    agence = models.ForeignKey(Agence, on_delete=models.PROTECT)
    notes = models.TextField(blank=True)

    class Meta:
        ordering = ["-date"]
