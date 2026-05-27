from decimal import Decimal
from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from django.db import transaction
from django.utils import timezone
from core.permissions import AgenceFilterMixin
from .models import SessionCaisse, MouvementCaisse, Reglement
from .serializers import SessionCaisseSerializer, MouvementCaisseSerializer, ReglementSerializer


def maj_totaux_session(session):
    """Recalcule et sauvegarde les totaux d'une session depuis ses mouvements."""
    mvts = list(session.mouvements.all())
    session.total_especes  = sum(m.montant for m in mvts if m.mode == "especes"      and m.montant > 0)
    session.total_mobile   = sum(m.montant for m in mvts if m.mode == "mobile_money" and m.montant > 0)
    session.total_virement = sum(m.montant for m in mvts if m.mode == "virement"     and m.montant > 0)
    session.total_cheque   = sum(m.montant for m in mvts if m.mode == "cheque"       and m.montant > 0)
    session.save(update_fields=["total_especes","total_mobile","total_virement","total_cheque"])


class SessionCaisseViewSet(AgenceFilterMixin, viewsets.ModelViewSet):
    queryset = SessionCaisse.objects.select_related("utilisateur","agence").all()
    serializer_class = SessionCaisseSerializer
    filterset_fields = ["statut"]

    def perform_create(self, serializer):
        agence = self.request.user.agence
        if SessionCaisse.objects.filter(agence=agence, statut="ouverte").exists():
            from rest_framework.exceptions import ValidationError
            raise ValidationError("Une session est déjà ouverte pour cette agence.")
        count = SessionCaisse.objects.count() + 1
        serializer.save(numero=f"SES-{count:04d}", utilisateur=self.request.user, agence=agence)

    @action(detail=True, methods=["post"])
    def fermer(self, request, pk=None):
        session = self.get_object()
        if session.statut == "fermee":
            return Response({"error": "Session déjà fermée."}, status=400)

        fond_compte = Decimal(str(request.data.get("fond_compte", 0)))
        motif_ecart = request.data.get("motif_ecart", "")

        with transaction.atomic():
            maj_totaux_session(session)
            session.refresh_from_db()
            mvts = list(session.mouvements.all())
            sorties_especes = abs(sum(m.montant for m in mvts if m.mode == "especes" and m.montant < 0))
            theorique = session.fond_initial + session.total_especes - sorties_especes
            session.fond_compte  = fond_compte
            session.ecart        = fond_compte - theorique
            session.motif_ecart  = motif_ecart
            session.statut       = "fermee"
            session.fermeture_at = timezone.now()
            session.save()

        return Response(SessionCaisseSerializer(session).data)

    @action(detail=True, methods=["get"])
    def bilan(self, request, pk=None):
        session = self.get_object()
        mvts    = list(session.mouvements.all())
        entrees_esp  = float(sum(m.montant for m in mvts if m.mode=="especes"      and m.montant>0))
        entrees_mob  = float(sum(m.montant for m in mvts if m.mode=="mobile_money" and m.montant>0))
        entrees_vir  = float(sum(m.montant for m in mvts if m.mode=="virement"     and m.montant>0))
        entrees_chq  = float(sum(m.montant for m in mvts if m.mode=="cheque"       and m.montant>0))
        sorties_esp  = float(abs(sum(m.montant for m in mvts if m.mode=="especes"  and m.montant<0)))
        theorique    = float(session.fond_initial) + entrees_esp - sorties_esp
        return Response({
            "session":         SessionCaisseSerializer(session).data,
            "nb_transactions": len(mvts),
            "entrees": {"especes":entrees_esp,"mobile_money":entrees_mob,"virement":entrees_vir,"cheque":entrees_chq},
            "sorties_especes": sorties_esp,
            "total_entrees":   entrees_esp + entrees_mob + entrees_vir + entrees_chq,
            "fond_initial":    float(session.fond_initial),
            "theorique_especes": theorique,
            "fond_compte":     float(session.fond_compte) if session.fond_compte is not None else None,
            "ecart":           float(session.ecart) if session.ecart is not None else None,
            "motif_ecart":     session.motif_ecart or "",
        })


class MouvementCaisseViewSet(AgenceFilterMixin, viewsets.ModelViewSet):
    queryset = MouvementCaisse.objects.select_related("utilisateur","agence","session").all()
    serializer_class = MouvementCaisseSerializer
    filterset_fields = ["type","mode","session"]
    search_fields    = ["libelle","reference"]

    def perform_create(self, serializer):
        agence  = self.request.user.agence
        session = SessionCaisse.objects.filter(agence=agence, statut="ouverte").first()
        mouvement = serializer.save(utilisateur=self.request.user, agence=agence, session=session)
        if session:
            maj_totaux_session(session)
        return mouvement


class ReglementViewSet(AgenceFilterMixin, viewsets.ModelViewSet):
    queryset = Reglement.objects.select_related("client","utilisateur","agence").all()
    serializer_class = ReglementSerializer
    filterset_fields = ["mode"]
    search_fields    = ["numero","client__nom","facture_numero"]

    def perform_create(self, serializer):
        agence = self.request.user.agence
        count  = Reglement.objects.count() + 1
        with transaction.atomic():
            reg = serializer.save(numero=f"REG-{count:04d}", utilisateur=self.request.user, agence=agence)
            # Réduire solde client
            reg.client.solde_du = max(Decimal("0"), reg.client.solde_du - reg.montant)
            reg.client.save(update_fields=["solde_du"])
            # Mouvement caisse automatique
            session = SessionCaisse.objects.filter(agence=agence, statut="ouverte").first()
            MouvementCaisse.objects.create(
                session=session, type="reglement_client", mode=reg.mode,
                libelle=f"Règlement {reg.client.nom}" + (f" – {reg.facture_numero}" if reg.facture_numero else ""),
                montant=reg.montant, reference=reg.numero,
                utilisateur=self.request.user, agence=agence,
            )
            if session: maj_totaux_session(session)
