from rest_framework.routers import DefaultRouter
from .views import CommandeAchatViewSet, ReceptionViewSet
router = DefaultRouter()
router.register("achats/commandes", CommandeAchatViewSet)
router.register("achats/receptions", ReceptionViewSet)
urlpatterns = router.urls
