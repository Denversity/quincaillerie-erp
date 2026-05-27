from django.db import models
import uuid
from core.models import Agence

class Categorie(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    nom = models.CharField(max_length=80, unique=True)
    class Meta:
        ordering = ["nom"]
    def __str__(self): return self.nom

class Produit(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    code = models.CharField(max_length=30, unique=True)
    nom = models.CharField(max_length=200)
    categorie = models.ForeignKey(Categorie, on_delete=models.PROTECT, related_name="produits")
    unite = models.CharField(max_length=20, default="pce")
    prix_vente = models.DecimalField(max_digits=12, decimal_places=0)
    prix_achat = models.DecimalField(max_digits=12, decimal_places=0)
    tva = models.DecimalField(max_digits=5, decimal_places=2, default=19.25)
    stock_actuel = models.DecimalField(max_digits=12, decimal_places=3, default=0)
    stock_minimum = models.DecimalField(max_digits=12, decimal_places=3, default=5)
    emplacement = models.CharField(max_length=30, blank=True)
    agence = models.ForeignKey(Agence, on_delete=models.PROTECT, related_name="produits")
    actif = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["code"]

    def __str__(self): return f"{self.code} – {self.nom}"

    @property
    def en_rupture(self): return self.stock_actuel <= 0
    @property
    def stock_critique(self): return 0 < self.stock_actuel <= self.stock_minimum


class ProductUnit(models.Model):
    """
    Unites de vente d'un produit.
    Le stock est toujours gere dans Produit.unite (unite de reference).
    """
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    produit = models.ForeignKey(Produit, on_delete=models.CASCADE, related_name="unites_vente")
    code = models.CharField(max_length=20)
    libelle = models.CharField(max_length=50)
    coefficient_stock = models.DecimalField(max_digits=12, decimal_places=3, default=1)
    prix_unitaire = models.DecimalField(max_digits=12, decimal_places=0, null=True, blank=True)
    visible_caisse = models.BooleanField(default=True)
    actif = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["produit", "code"], name="uniq_product_unit_code"),
        ]
        ordering = ["libelle"]


class PricingRule(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    produit = models.ForeignKey(Produit, on_delete=models.CASCADE, related_name="pricing_rules")
    unite_vente = models.ForeignKey(ProductUnit, on_delete=models.CASCADE, related_name="pricing_rules", null=True, blank=True)
    quantite_min = models.DecimalField(max_digits=12, decimal_places=3, default=1)
    prix_unitaire = models.DecimalField(max_digits=12, decimal_places=0)
    priorite = models.PositiveSmallIntegerField(default=10)
    actif = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["priorite", "-quantite_min"]
