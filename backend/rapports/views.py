"""
rapports/views.py
Toutes les vues de reporting connectées à la base de données PostgreSQL.
Marge brute = total_ht_ventes - coût_achat_des_produits_vendus.
"""
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from django.db.models import Sum, Count, F, Q, DecimalField, ExpressionWrapper
from django.db.models.functions import TruncDate, TruncMonth, TruncWeek
from django.utils import timezone
from datetime import timedelta, date
from decimal import Decimal


def _agence_filter(user):
    """Retourne le filtre agence selon le rôle de l'utilisateur."""
    if user.role == "administrateur":
        return {}
    return {"agence": user.agence}


def _get_tva():
    from core.models import ConfigParam
    try:
        return float(ConfigParam.get("tva", "19.25"))
    except Exception:
        return 19.25


# ─── Marge brute helper ───────────────────────────────────────────────────────
def _calcul_marge(factures_qs):
    """
    Calcule la marge brute totale d'un queryset de factures.
    Marge = Σ (prix_vente_unitaire - prix_achat) × quantité × (1 - remise/100)
    """
    from ventes.models import LigneFacture
    lignes = LigneFacture.objects.filter(
        facture__in=factures_qs
    ).select_related("produit")

    marge = sum(
        (float(l.prix_unitaire) - float(l.produit.prix_achat))
        * float(l.quantite)
        * (1 - float(l.remise) / 100)
        for l in lignes
    )
    return round(marge)


# ─── Dashboard ────────────────────────────────────────────────────────────────
class DashboardView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        from ventes.models import Facture
        from produits.models import Produit
        from core.models import Client
        from tresorerie.models import SessionCaisse

        user = request.user
        af   = _agence_filter(user)

        aujourd_hui = timezone.localdate()
        debut_mois  = aujourd_hui.replace(day=1)
        debut_semaine = aujourd_hui - timedelta(days=aujourd_hui.weekday())

        # KPIs ventes
        qs_jour = Facture.objects.filter(statut="validee", date_facture__date=aujourd_hui, **af)
        qs_mois = Facture.objects.filter(statut="validee", date_facture__date__gte=debut_mois, **af)
        qs_sem  = Facture.objects.filter(statut="validee", date_facture__date__gte=debut_semaine, **af)

        ventes_jour = qs_jour.aggregate(total=Sum("total_ttc"), nb=Count("id"), ht=Sum("total_ht"))
        ventes_mois = qs_mois.aggregate(total=Sum("total_ttc"), nb=Count("id"), ht=Sum("total_ht"))
        ventes_sem  = qs_sem.aggregate(total=Sum("total_ttc"),  nb=Count("id"), ht=Sum("total_ht"))

        # Marges brutes
        marge_jour = _calcul_marge(qs_jour)
        marge_mois = _calcul_marge(qs_mois)
        marge_sem  = _calcul_marge(qs_sem)

        ht_jour = int(ventes_jour["ht"] or 0)
        ht_mois = int(ventes_mois["ht"] or 0)
        ht_sem  = int(ventes_sem["ht"]  or 0)

        # Stock
        ruptures     = Produit.objects.filter(stock_actuel__lte=0, actif=True, **af).count()
        alertes_stock = Produit.objects.filter(
            stock_actuel__gt=0, stock_actuel__lte=F("stock_minimum"), actif=True, **af
        ).count()

        # Clients en retard
        clients_en_retard = Client.objects.filter(solde_du__gt=0, **af).count()

        # Session caisse active
        session_active = SessionCaisse.objects.filter(statut="ouverte", **af).first()

        # Ventes 7 derniers jours avec marge
        ventes_7j = []
        for i in range(6, -1, -1):
            d   = aujourd_hui - timedelta(days=i)
            qs_d = Facture.objects.filter(statut="validee", date_facture__date=d, **af)
            agg  = qs_d.aggregate(ttc=Sum("total_ttc"), ht=Sum("total_ht"))
            ventes_7j.append({
                "jour":        d.strftime("%a %d/%m"),
                "ttc":         int(agg["ttc"] or 0),
                "ht":          int(agg["ht"]  or 0),
                "marge_brute": _calcul_marge(qs_d),
            })

        # Trésorerie session active
        tresorerie_session = None
        if session_active:
            from tresorerie.serializers import SessionCaisseSerializer
            tresorerie_session = SessionCaisseSerializer(session_active).data

        return Response({
            "ventes_jour": {
                "total": int(ventes_jour["total"] or 0),
                "nb":    ventes_jour["nb"],
                "ht":    ht_jour,
                "marge_brute": marge_jour,
                "marge_pct":   round(marge_jour / ht_jour * 100, 1) if ht_jour else 0,
            },
            "ventes_semaine": {
                "total": int(ventes_sem["total"] or 0),
                "nb":    ventes_sem["nb"],
                "ht":    ht_sem,
                "marge_brute": marge_sem,
                "marge_pct":   round(marge_sem / ht_sem * 100, 1) if ht_sem else 0,
            },
            "ventes_mois": {
                "total": int(ventes_mois["total"] or 0),
                "nb":    ventes_mois["nb"],
                "ht":    ht_mois,
                "marge_brute": marge_mois,
                "marge_pct":   round(marge_mois / ht_mois * 100, 1) if ht_mois else 0,
            },
            "ruptures":         ruptures,
            "alertes_stock":    alertes_stock,
            "clients_en_retard": clients_en_retard,
            "session_active":   tresorerie_session,
            "tva":              _get_tva(),
            "ventes_7j":        ventes_7j,
        })


# ─── Rapport Ventes + Marge ───────────────────────────────────────────────────
class RapportVentesView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        from ventes.models import Facture
        user       = request.user
        af         = _agence_filter(user)
        date_debut = request.query_params.get("date_debut")
        date_fin   = request.query_params.get("date_fin")
        grouper_par = request.query_params.get("grouper_par", "jour")  # jour|mois|semaine

        qs = Facture.objects.filter(statut="validee", **af)
        if date_debut:
            qs = qs.filter(date_facture__date__gte=date_debut)
        if date_fin:
            qs = qs.filter(date_facture__date__lte=date_fin)

        totaux = qs.aggregate(
            ht=Sum("total_ht"), tva=Sum("total_tva"), ttc=Sum("total_ttc"), nb=Count("id")
        )
        marge_totale = _calcul_marge(qs)
        ht_total = int(totaux["ht"] or 0)

        # Par mode de paiement
        par_mode = list(
            qs.values("mode_paiement")
              .annotate(total=Sum("total_ttc"), nb=Count("id"))
              .order_by("-total")
        )

        # Évolution temporelle
        if grouper_par == "mois":
            trunc = TruncMonth("date_facture")
        elif grouper_par == "semaine":
            trunc = TruncWeek("date_facture")
        else:
            trunc = TruncDate("date_facture")

        evolution_qs = (
            qs.annotate(periode=trunc)
              .values("periode")
              .annotate(ttc=Sum("total_ttc"), ht=Sum("total_ht"), nb=Count("id"))
              .order_by("periode")
        )
        evolution = []
        for row in evolution_qs:
            periode_str = row["periode"].strftime("%Y-%m-%d") if row["periode"] else ""
            # Marge de la période
            qs_periode = qs.filter(date_facture__date=row["periode"].date() if hasattr(row["periode"], "date") else row["periode"])
            m = _calcul_marge(qs_periode)
            ht_p = int(row["ht"] or 0)
            evolution.append({
                "periode":     periode_str,
                "ttc":         int(row["ttc"] or 0),
                "ht":          ht_p,
                "nb":          row["nb"],
                "marge_brute": m,
                "marge_pct":   round(m / ht_p * 100, 1) if ht_p else 0,
            })

        return Response({
            "totaux": {
                "ht":          ht_total,
                "tva":         int(totaux["tva"]  or 0),
                "ttc":         int(totaux["ttc"]  or 0),
                "nb":          totaux["nb"],
                "marge_brute": marge_totale,
                "marge_pct":   round(marge_totale / ht_total * 100, 1) if ht_total else 0,
            },
            "par_mode":  par_mode,
            "evolution": evolution,
        })


# ─── Rapport par Client ───────────────────────────────────────────────────────
class RapportClientsView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        from ventes.models import Facture, LigneFacture
        from core.models import Client
        user       = request.user
        af         = _agence_filter(user)
        date_debut = request.query_params.get("date_debut")
        date_fin   = request.query_params.get("date_fin")
        limit      = int(request.query_params.get("limit", 20))

        qs = Facture.objects.filter(statut="validee", client__isnull=False, **af)
        if date_debut: qs = qs.filter(date_facture__date__gte=date_debut)
        if date_fin:   qs = qs.filter(date_facture__date__lte=date_fin)

        par_client_agg = (
            qs.values("client__id", "client__nom", "client__code", "client__categorie",
                      "client__solde_du", "client__niveau_fidelite")
              .annotate(
                  total_ttc=Sum("total_ttc"),
                  total_ht=Sum("total_ht"),
                  nb_factures=Count("id"),
              )
              .order_by("-total_ttc")[:limit]
        )

        result = []
        for row in par_client_agg:
            qs_client = qs.filter(client__id=row["client__id"])
            marge = _calcul_marge(qs_client)
            ht    = int(row["total_ht"] or 0)
            result.append({
                "client_id":      str(row["client__id"]),
                "client_nom":     row["client__nom"],
                "client_code":    row["client__code"],
                "categorie":      row["client__categorie"],
                "niveau_fidelite": row["client__niveau_fidelite"],
                "solde_du":       float(row["client__solde_du"] or 0),
                "total_ttc":      int(row["total_ttc"] or 0),
                "total_ht":       ht,
                "nb_factures":    row["nb_factures"],
                "marge_brute":    marge,
                "marge_pct":      round(marge / ht * 100, 1) if ht else 0,
            })

        return Response({"par_client": result})


# ─── Rapport par Session Caisse ───────────────────────────────────────────────
class RapportSessionsView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        from tresorerie.models import SessionCaisse, MouvementCaisse
        from ventes.models import Facture
        user       = request.user
        af         = _agence_filter(user)
        date_debut = request.query_params.get("date_debut")
        date_fin   = request.query_params.get("date_fin")

        qs = SessionCaisse.objects.filter(**af).select_related("utilisateur", "agence")
        if date_debut: qs = qs.filter(ouverture_at__date__gte=date_debut)
        if date_fin:   qs = qs.filter(ouverture_at__date__lte=date_fin)

        sessions_data = []
        for session in qs.order_by("-ouverture_at"):
            # Factures pendant cette session
            fac_qs = Facture.objects.filter(
                statut="validee", agence=session.agence,
                date_facture__gte=session.ouverture_at,
            )
            if session.fermeture_at:
                fac_qs = fac_qs.filter(date_facture__lte=session.fermeture_at)

            agg   = fac_qs.aggregate(ttc=Sum("total_ttc"), ht=Sum("total_ht"), nb=Count("id"))
            marge = _calcul_marge(fac_qs)
            ht    = int(agg["ht"] or 0)

            sessions_data.append({
                "id":              str(session.id),
                "numero":          session.numero,
                "utilisateur":     session.utilisateur.nom,
                "agence":          session.agence.nom,
                "ouverture_at":    session.ouverture_at.isoformat(),
                "fermeture_at":    session.fermeture_at.isoformat() if session.fermeture_at else None,
                "statut":          session.statut,
                "fond_initial":    float(session.fond_initial),
                "fond_compte":     float(session.fond_compte) if session.fond_compte is not None else None,
                "ecart":           float(session.ecart) if session.ecart is not None else None,
                "total_especes":   float(session.total_especes),
                "total_mobile":    float(session.total_mobile),
                "total_virement":  float(session.total_virement),
                "total_cheque":    float(session.total_cheque),
                "nb_factures":     agg["nb"],
                "ca_ttc":          int(agg["ttc"] or 0),
                "ca_ht":           ht,
                "marge_brute":     marge,
                "marge_pct":       round(marge / ht * 100, 1) if ht else 0,
            })

        return Response({"sessions": sessions_data})


# ─── Rapport Stock ────────────────────────────────────────────────────────────
class RapportStockView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        from produits.models import Produit
        user = request.user
        af   = _agence_filter(user)

        qs = Produit.objects.filter(actif=True, **af)
        valeur_stock  = qs.aggregate(v=Sum(F("stock_actuel") * F("prix_achat")))["v"] or 0
        valeur_vente  = qs.aggregate(v=Sum(F("stock_actuel") * F("prix_vente")))["v"] or 0
        marge_stock   = round(float(valeur_vente) - float(valeur_stock))
        ruptures      = list(qs.filter(stock_actuel__lte=0).values(
            "code", "nom", "stock_minimum", "prix_achat", "prix_vente"
        )[:30])
        critiques     = list(qs.filter(
            stock_actuel__gt=0, stock_actuel__lte=F("stock_minimum")
        ).values("code", "nom", "stock_actuel", "stock_minimum", "prix_achat", "prix_vente")[:30])

        return Response({
            "valeur_stock":  int(valeur_stock),
            "valeur_vente":  int(valeur_vente),
            "marge_stock":   marge_stock,
            "nb_references": qs.count(),
            "ruptures":      ruptures,
            "critiques":     critiques,
        })


# ─── Rapport Trésorerie ───────────────────────────────────────────────────────
class RapportTresorerieView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        from tresorerie.models import MouvementCaisse, SessionCaisse
        user       = request.user
        af         = _agence_filter(user)
        date_debut = request.query_params.get("date_debut")
        date_fin   = request.query_params.get("date_fin")

        qs = MouvementCaisse.objects.filter(**af)
        if date_debut: qs = qs.filter(date__date__gte=date_debut)
        if date_fin:   qs = qs.filter(date__date__lte=date_fin)

        entrees   = qs.filter(montant__gt=0).aggregate(s=Sum("montant"))["s"] or 0
        sorties   = abs(qs.filter(montant__lt=0).aggregate(s=Sum("montant"))["s"] or 0)
        solde_net = float(entrees) - float(sorties)

        par_type = list(
            qs.values("type")
              .annotate(total=Sum("montant"), nb=Count("id"))
              .order_by("-total")
        )
        par_mode = list(
            qs.values("mode")
              .annotate(total=Sum("montant"), nb=Count("id"))
              .order_by("-total")
        )

        return Response({
            "entrees":   float(entrees),
            "sorties":   float(sorties),
            "solde_net": solde_net,
            "par_type":  par_type,
            "par_mode":  par_mode,
        })
