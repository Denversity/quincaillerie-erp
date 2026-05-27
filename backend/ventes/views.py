from decimal import Decimal
from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework import status as drf_status
from core.permissions import AgenceFilterMixin
from core.services.audit_service import log_sensitive_action
from core.services.idempotency_service import get_cached_response, store_response
from .models import Facture
from .serializers import FactureReadSerializer, FactureWriteSerializer


def creer_mouvement_caisse_vente(facture, utilisateur, agence):
    """Crée automatiquement un mouvement de caisse pour chaque vente validée."""
    from tresorerie.models import SessionCaisse, MouvementCaisse
    from tresorerie.views import maj_totaux_session
    # Ne créer le mouvement que si la facture n'est pas à crédit
    if facture.mode_paiement == "credit":
        return
    session = SessionCaisse.objects.filter(agence=agence, statut="ouverte").first()
    MouvementCaisse.objects.create(
        session   = session,
        type      = "vente",
        mode      = facture.mode_paiement,
        libelle   = f"Vente {facture.numero} – {facture.client_nom or 'Comptoir'}",
        montant   = facture.total_ttc,
        reference = facture.numero,
        utilisateur = utilisateur,
        agence    = agence,
    )
    if session:
        maj_totaux_session(session)


class FactureViewSet(AgenceFilterMixin, viewsets.ModelViewSet):
    queryset = Facture.objects.select_related(
        "client","utilisateur","agence"
    ).prefetch_related("lignes__produit").order_by("-date_facture")
    filterset_fields = ["type","statut","mode_paiement"]
    search_fields    = ["numero","client_nom"]

    def get_serializer_class(self):
        if self.action == "create":
            return FactureWriteSerializer
        return FactureReadSerializer

    def perform_create(self, serializer):
        return serializer.save(utilisateur=self.request.user, agence=self.request.user.agence)

    def create(self, request, *args, **kwargs):
        idem_key = request.headers.get("Idempotency-Key")
        if idem_key:
            cached = get_cached_response(key=idem_key, endpoint="factures.create", agence=request.user.agence)
            if cached:
                return Response(cached.reponse, status=cached.statut_http)
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        facture = self.perform_create(serializer)
        # Créer mouvement caisse automatiquement
        if facture.statut == "validee":
            creer_mouvement_caisse_vente(facture, request.user, request.user.agence)
        payload = FactureReadSerializer(facture).data
        if idem_key:
            store_response(
                key=idem_key,
                endpoint="factures.create",
                payload=request.data,
                response_payload=payload,
                status_code=drf_status.HTTP_201_CREATED,
                user=request.user,
                agence=request.user.agence,
            )
        return Response(payload, status=drf_status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"])
    def valider(self, request, pk=None):
        facture = self.get_object()
        if facture.statut != "brouillon":
            return Response({"error": "Seul un brouillon peut être validé"}, status=400)
        from django.db import transaction
        from stock.views import creer_mouvement
        with transaction.atomic():
            for ligne in facture.lignes.all():
                creer_mouvement(ligne.produit,"sortie",-float(ligne.quantite),
                    f"Vente {facture.numero}",request.user,facture.agence,facture.numero)
            facture.statut = "validee"
            facture.save()
            log_sensitive_action(
                action="admin_action",
                utilisateur=request.user,
                agence=facture.agence,
                cible_type="facture",
                cible_id=facture.id,
                details={"event": "validation_facture", "numero": facture.numero},
                ip=request.META.get("REMOTE_ADDR"),
            )
        creer_mouvement_caisse_vente(facture, request.user, facture.agence)
        return Response(FactureReadSerializer(facture).data)

    @action(detail=True, methods=["post"])
    def annuler(self, request, pk=None):
        facture = self.get_object()
        if facture.statut == "annulee":
            return Response({"error": "Déjà annulée"}, status=400)
        from django.db import transaction
        from stock.views import creer_mouvement
        with transaction.atomic():
            if facture.statut == "validee":
                for ligne in facture.lignes.all():
                    creer_mouvement(ligne.produit,"entree",float(ligne.quantite),
                        f"Annulation {facture.numero}",request.user,facture.agence,facture.numero)
            facture.statut = "annulee"
            facture.save()
            log_sensitive_action(
                action="annulation_vente",
                utilisateur=request.user,
                agence=facture.agence,
                cible_type="facture",
                cible_id=facture.id,
                details={"numero": facture.numero},
                ip=request.META.get("REMOTE_ADDR"),
            )
        return Response(FactureReadSerializer(facture).data)
