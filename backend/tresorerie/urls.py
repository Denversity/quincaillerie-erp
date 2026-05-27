from rest_framework.routers import DefaultRouter
from .views import SessionCaisseViewSet, MouvementCaisseViewSet, ReglementViewSet
router = DefaultRouter()
router.register("tresorerie/sessions", SessionCaisseViewSet)
router.register("tresorerie/mouvements", MouvementCaisseViewSet)
router.register("tresorerie/reglements", ReglementViewSet)
urlpatterns = router.urls
