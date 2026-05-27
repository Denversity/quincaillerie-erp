from django.urls import path
from .views import (
    DashboardView,
    RapportVentesView,
    RapportClientsView,
    RapportSessionsView,
    RapportStockView,
    RapportTresorerieView,
)

urlpatterns = [
    path("rapports/dashboard/",   DashboardView.as_view()),
    path("rapports/ventes/",      RapportVentesView.as_view()),
    path("rapports/clients/",     RapportClientsView.as_view()),
    path("rapports/sessions/",    RapportSessionsView.as_view()),
    path("rapports/stock/",       RapportStockView.as_view()),
    path("rapports/tresorerie/",  RapportTresorerieView.as_view()),
]
