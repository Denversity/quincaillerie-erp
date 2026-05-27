from rest_framework.routers import DefaultRouter
from .views import MouvementStockViewSet, TransfertStockViewSet, InventaireViewSet
router = DefaultRouter()
router.register("stock/mouvements", MouvementStockViewSet)
router.register("stock/transferts", TransfertStockViewSet)
router.register("stock/inventaires", InventaireViewSet)
urlpatterns = router.urls
