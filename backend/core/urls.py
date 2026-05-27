from rest_framework.routers import DefaultRouter
from django.urls import path
from .views import (
    AgenceViewSet, UtilisateurViewSet, ClientViewSet,
    FournisseurViewSet, PaiementFournisseurViewSet, PaiementClientViewSet,
    WhatsAppTemplateViewSet, ScheduledWhatsAppMessageViewSet, AuditLogViewSet,
    TVAConfigView, ParametresView,
)

router = DefaultRouter()
router.register("agences",                AgenceViewSet)
router.register("utilisateurs",           UtilisateurViewSet)
router.register("clients",                ClientViewSet)
router.register("fournisseurs",           FournisseurViewSet)
router.register("paiements-fournisseurs", PaiementFournisseurViewSet)
router.register("paiements-clients",      PaiementClientViewSet)
router.register("whatsapp-templates",     WhatsAppTemplateViewSet)
router.register("scheduled-messages",     ScheduledWhatsAppMessageViewSet)
router.register("audit-logs",             AuditLogViewSet)

urlpatterns = router.urls + [
    path("parametres/tva/",        TVAConfigView.as_view()),
    path("parametres/",            ParametresView.as_view()),
]
