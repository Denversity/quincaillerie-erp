from rest_framework.routers import DefaultRouter
from .views import ProduitViewSet, CategorieViewSet, ProductUnitViewSet, PricingRuleViewSet
router = DefaultRouter()
router.register("produits", ProduitViewSet)
router.register("categories", CategorieViewSet)
router.register("produit-unites", ProductUnitViewSet)
router.register("pricing-rules", PricingRuleViewSet)
urlpatterns = router.urls
