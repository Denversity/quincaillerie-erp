from rest_framework import viewsets
from rest_framework.permissions import IsAuthenticated
from core.permissions import AgenceFilterMixin
from .models import Produit, Categorie, ProductUnit, PricingRule
from .serializers import ProduitSerializer, CategorieSerializer, ProductUnitSerializer, PricingRuleSerializer


class CategorieViewSet(viewsets.ModelViewSet):
    queryset = Categorie.objects.all().order_by("nom")
    serializer_class = CategorieSerializer
    permission_classes = [IsAuthenticated]


class ProduitViewSet(AgenceFilterMixin, viewsets.ModelViewSet):
    queryset = Produit.objects.select_related("categorie","agence").filter(actif=True)
    serializer_class = ProduitSerializer
    search_fields = ["nom", "code", "emplacement"]
    filterset_fields = ["actif"]
    ordering_fields = ["code", "nom", "stock_actuel", "prix_vente"]

    def perform_create(self, serializer):
        count = Produit.objects.count() + 1
        serializer.save(code=f"ART-{count:04d}", agence=self.request.user.agence)


class ProductUnitViewSet(AgenceFilterMixin, viewsets.ModelViewSet):
    queryset = ProductUnit.objects.select_related("produit", "produit__agence").filter(actif=True)
    serializer_class = ProductUnitSerializer
    filterset_fields = ["produit", "visible_caisse", "actif"]
    search_fields = ["code", "libelle", "produit__nom", "produit__code"]


class PricingRuleViewSet(AgenceFilterMixin, viewsets.ModelViewSet):
    queryset = PricingRule.objects.select_related("produit", "produit__agence", "unite_vente").filter(actif=True)
    serializer_class = PricingRuleSerializer
    filterset_fields = ["produit", "unite_vente", "actif"]
