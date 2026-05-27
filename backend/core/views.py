from decimal import Decimal
from django.utils import timezone
from rest_framework import viewsets, permissions, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.views import APIView
from django.db import transaction, models as django_models
from django.db import models

from .models import (
    Agence,
    Utilisateur,
    Client,
    Fournisseur,
    PaiementFournisseur,
    PaiementClient,
    ConfigParam,
    WhatsAppTemplate,
    ScheduledWhatsAppMessage,
    AuditLog,
)
from .serializers import (
    AgenceSerializer, UtilisateurSerializer, MeSerializer,
    ClientSerializer, FournisseurSerializer, PaiementFournisseurSerializer,
    PaiementClientSerializer,
    WhatsAppTemplateSerializer, ScheduledWhatsAppMessageSerializer, AuditLogSerializer,
)
from .permissions import IsAdminOrReadOnly, AgenceFilterMixin
from .services.audit_service import log_sensitive_action
from .services.credit_service import apply_credit_payment, allocate_payment_fifo


# ─── TVA (persistante en BD) ──────────────────────────────────────────────────
class TVAConfigView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        tva = ConfigParam.get("tva", "19.25")
        return Response({"tva": float(tva)})

    def post(self, request):
        try:
            val = float(request.data.get("tva", 19.25))
            if val < 0 or val > 100:
                return Response({"error": "TVA hors plage [0-100]."}, status=400)
            ConfigParam.set("tva", val)
            return Response({"tva": val})
        except (TypeError, ValueError):
            return Response({"error": "Valeur invalide."}, status=400)


# ─── Paramètres généraux (agence, société) ────────────────────────────────────
class ParametresView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        return Response({
            "tva":       float(ConfigParam.get("tva", "19.25")),
            "nom_societe": ConfigParam.get("nom_societe", ""),
            "telephone":   ConfigParam.get("telephone",   ""),
            "adresse":     ConfigParam.get("adresse",     ""),
            "devise":      ConfigParam.get("devise",       "FCFA"),
            "offline_scope": ConfigParam.get("offline_scope", "messaging_only"),
        })

    def post(self, request):
        if request.user.role != "administrateur":
            return Response({"error": "Accès réservé à l'administrateur."}, status=403)
        for key in ["tva", "nom_societe", "telephone", "adresse", "devise", "offline_scope"]:
            if key in request.data:
                if key == "tva":
                    try:
                        val = float(request.data["tva"])
                        if val < 0 or val > 100:
                            return Response({"error": "TVA hors plage."}, status=400)
                    except (TypeError, ValueError):
                        return Response({"error": "TVA invalide."}, status=400)
                if key == "offline_scope":
                    if request.data[key] not in ["messaging_only", "full_pos"]:
                        return Response({"error": "offline_scope invalide."}, status=400)
                ConfigParam.set(key, request.data[key])
        return Response({"status": "ok"})


# ─── Agences ──────────────────────────────────────────────────────────────────
class AgenceViewSet(viewsets.ModelViewSet):
    queryset = Agence.objects.all()
    serializer_class = AgenceSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        # Admin voit tout; les autres voient seulement leur agence active
        if self.request.user.role == "administrateur":
            return Agence.objects.all().order_by("code")
        return Agence.objects.filter(actif=True).order_by("code")

    def get_permissions(self):
        if self.action in ["create", "update", "partial_update", "destroy"]:
            return [permissions.IsAuthenticated(), IsAdminOrReadOnly()]
        return [permissions.IsAuthenticated()]

    def perform_create(self, serializer):
        if self.request.user.role != "administrateur":
            from rest_framework.exceptions import PermissionDenied
            raise PermissionDenied("Seul un administrateur peut créer une agence.")
        serializer.save()

    @action(detail=True, methods=["post"])
    def toggle_actif(self, request, pk=None):
        if request.user.role != "administrateur":
            return Response({"error": "Réservé à l'administrateur."}, status=403)
        agence = self.get_object()
        agence.actif = not agence.actif
        agence.save(update_fields=["actif"])
        return Response({"actif": agence.actif})


# ─── Utilisateurs ─────────────────────────────────────────────────────────────
class UtilisateurViewSet(viewsets.ModelViewSet):
    queryset = Utilisateur.objects.select_related("agence").all()
    serializer_class = UtilisateurSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        qs = Utilisateur.objects.select_related("agence").all()
        # Responsable : voit seulement son agence
        if self.request.user.role == "responsable":
            qs = qs.filter(agence=self.request.user.agence)
        return qs.order_by("nom")

    def get_permissions(self):
        if self.action in ["create", "update", "partial_update", "destroy"]:
            return [permissions.IsAuthenticated(), IsAdminOrReadOnly()]
        return [permissions.IsAuthenticated()]

    @action(detail=False, methods=["get"], permission_classes=[permissions.IsAuthenticated])
    def me(self, request):
        return Response(MeSerializer(request.user).data)

    @action(detail=True, methods=["post"])
    def toggle_actif(self, request, pk=None):
        if request.user.role not in ["administrateur", "responsable"]:
            return Response({"error": "Permission insuffisante."}, status=403)
        user = self.get_object()
        if user.id == request.user.id:
            return Response({"error": "Impossible de se désactiver soi-même."}, status=400)
        user.actif = not user.actif
        user.save(update_fields=["actif"])
        return Response({"actif": user.actif})

    def destroy(self, request, *args, **kwargs):
        if request.user.role != "administrateur":
            return Response({"error": "Réservé à l'administrateur."}, status=403)
        user = self.get_object()
        if user.id == request.user.id:
            return Response({"error": "Impossible de se supprimer soi-même."}, status=400)
        # Soft-delete : désactiver plutôt que supprimer (intégrité des données)
        user.actif = False
        user.save(update_fields=["actif"])
        return Response(status=status.HTTP_204_NO_CONTENT)


# ─── Clients ──────────────────────────────────────────────────────────────────
class ClientViewSet(AgenceFilterMixin, viewsets.ModelViewSet):
    queryset = Client.objects.select_related("agence").filter(actif=True).order_by("nom")
    serializer_class = ClientSerializer
    search_fields = ["nom", "code", "telephone"]
    filterset_fields = ["categorie", "niveau_fidelite"]

    def perform_create(self, serializer):
        serializer.save(
            code=f"CLI-{Client.objects.count()+1:04d}",
            agence=self.request.user.agence,
        )

    @action(detail=True, methods=["get"])
    def historique(self, request, pk=None):
        """
        Historique complet client : factures + paiements + solde.
        Inclut marge brute par facture.
        """
        client = self.get_object()
        from ventes.models import Facture, LigneFacture
        from tresorerie.models import Reglement

        factures = Facture.objects.filter(
            client=client, statut="validee"
        ).prefetch_related("lignes__produit").order_by("-date_facture")

        paiements_reg = Reglement.objects.filter(client=client).order_by("-date")
        paiements_direct = PaiementClient.objects.filter(client=client).order_by("-date")

        # Calcul marge brute par facture
        factures_data = []
        marge_totale = 0
        for f in factures:
            marge_ht = sum(
                (float(l.prix_unitaire) - float(l.produit.prix_achat)) * float(l.quantite) * (1 - float(l.remise) / 100)
                for l in f.lignes.all()
            )
            marge_totale += marge_ht
            factures_data.append({
                "id": str(f.id),
                "numero": f.numero,
                "date": f.date_facture.isoformat(),
                "total_ht": float(f.total_ht),
                "total_tva": float(f.total_tva),
                "total_ttc": float(f.total_ttc),
                "mode_paiement": f.mode_paiement,
                "marge_brute": round(marge_ht),
                "marge_pct": round(marge_ht / float(f.total_ht) * 100, 1) if f.total_ht else 0,
            })

        total_facture  = sum(f["total_ttc"] for f in factures_data)
        total_reglements = sum(float(r.montant) for r in paiements_reg)
        total_paiements  = sum(float(p.montant) for p in paiements_direct)
        total_encaisse   = total_reglements + total_paiements
        solde_reel       = float(client.solde_du)

        return Response({
            "client": ClientSerializer(client).data,
            "solde": solde_reel,
            "total_facture": total_facture,
            "total_encaisse": total_encaisse,
            "marge_brute_totale": round(marge_totale),
            "nb_factures": len(factures_data),
            "factures": factures_data,
            "reglements": [
                {
                    "id": str(r.id), "numero": r.numero,
                    "date": r.date.isoformat(), "mode": r.mode,
                    "montant": float(r.montant), "facture_numero": r.facture_numero,
                    "notes": r.notes, "source": "reglement",
                }
                for r in paiements_reg
            ],
            "paiements_directs": [
                {
                    "id": str(p.id), "numero": p.numero,
                    "date": p.date.isoformat(), "mode": p.mode,
                    "montant": float(p.montant), "facture_numero": p.facture_numero,
                    "notes": p.notes, "source": "paiement_direct",
                }
                for p in paiements_direct
            ],
        })

    @action(detail=True, methods=["get"])
    def factures_impayees(self, request, pk=None):
        """
        Retourne les factures à crédit non soldées pour ce client.
        Utilise une allocation FIFO : les paiements sont imputés sur les
        factures les plus anciennes en premier, indépendamment du n° de facture
        saisi lors du paiement (qui est optionnel et souvent absent).
        """
        client = self.get_object()
        from ventes.models import Facture

        # 1. Toutes les factures à crédit, de la plus ancienne à la plus récente
        factures = list(Facture.objects.filter(
            client=client,
            statut="validee",
            mode_paiement="credit",
        ).order_by("date_facture"))

        if not factures:
            return Response([])

        # 2. Total de tous les paiements déjà encaissés de ce client
        total_paiements = PaiementClient.objects.filter(
            client=client
        ).aggregate(total=models.Sum("montant"))["total"] or Decimal("0")

        # 3. Allocation FIFO : imputer les paiements sur les factures les plus anciennes
        budget_restant = total_paiements
        result = []

        for f in factures:
            montant_facture = f.total_ttc
            if budget_restant >= montant_facture:
                # Cette facture est entièrement couverte
                budget_restant -= montant_facture
                # Ne pas l'inclure — soldée
            else:
                # Partiellement ou pas du tout couverte
                deja_paye = budget_restant
                restant   = montant_facture - deja_paye
                budget_restant = Decimal("0")
                result.append({
                    "id":        str(f.id),
                    "numero":    f.numero,
                    "date":      f.date_facture.isoformat(),
                    "total_ttc": float(montant_facture),
                    "deja_paye": float(deja_paye),
                    "restant":   float(restant),
                })

        return Response(result)

    @action(detail=True, methods=["post"])
    def payer(self, request, pk=None):
        """
        Enregistrer un paiement client.
        - Réduit solde_du (si montant <= solde_du)
        - Si montant > solde_du → le surplus est un crédit (solde_du peut être négatif)
        - Met à jour les points de fidélité
        - Génère un MouvementCaisse
        """
        client  = self.get_object()
        montant = request.data.get("montant")
        mode    = request.data.get("mode", "especes")
        notes   = request.data.get("notes", "")
        facture_numero = request.data.get("facture_numero", "")

        if not montant:
            return Response({"error": "Montant obligatoire."}, status=400)
        try:
            montant = Decimal(str(montant))
            if montant <= 0:
                return Response({"error": "Le montant doit être positif."}, status=400)
        except Exception:
            return Response({"error": "Montant invalide."}, status=400)

        from tresorerie.models import SessionCaisse, MouvementCaisse
        from tresorerie.views import maj_totaux_session

        solde_avant = client.solde_du
        count = PaiementClient.objects.count() + 1

        with transaction.atomic():
            paiement = PaiementClient.objects.create(
                numero=f"PAC-{count:04d}",
                client=client,
                facture_numero=facture_numero,
                mode=mode,
                montant=montant,
                notes=notes,
                utilisateur=request.user,
                agence=request.user.agence,
            )
            # Ledger append-only et mise a jour du solde client
            apply_credit_payment(
                client=client,
                paiement=paiement,
                utilisateur=request.user,
                agence=request.user.agence,
                note=facture_numero or notes,
            )

            from ventes.models import Facture
            factures_credit = Facture.objects.filter(
                client=client, statut="validee", mode_paiement="credit"
            ).order_by("date_facture")
            allocate_payment_fifo(paiement=paiement, factures=factures_credit)

            # Points de fidélité sur le règlement (1 pt / 1 000 FCFA)
            pts_bonus = int(montant // Decimal("1000"))
            if pts_bonus > 0:
                client.points_fidelite += pts_bonus
                client.mettre_a_jour_niveau()

            client.save(update_fields=["solde_du", "points_fidelite", "niveau_fidelite"])

            # Mouvement de caisse — session optionnelle
            session = SessionCaisse.objects.filter(
                agence=request.user.agence, statut="ouverte"
            ).first()
            MouvementCaisse.objects.create(
                session=session,
                type="reglement_client",
                mode=mode,
                libelle=f"Règlement {client.nom}"
                        + (f" – {facture_numero}" if facture_numero else "")
                        + (f" – {notes}" if notes else ""),
                montant=montant,
                reference=paiement.numero,
                utilisateur=request.user,
                agence=request.user.agence,
            )
            if session:
                maj_totaux_session(session)

            log_sensitive_action(
                action="admin_action",
                utilisateur=request.user,
                agence=request.user.agence,
                cible_type="client",
                cible_id=client.id,
                details={"event": "paiement_client", "paiement_numero": paiement.numero, "montant": float(montant)},
                ip=request.META.get("REMOTE_ADDR"),
            )

        # Retourner paiement + soldes avant/après + fidélité
        data = PaiementClientSerializer(paiement).data
        data["solde_avant"]      = float(solde_avant)
        data["solde_apres"]      = float(client.solde_du)
        data["points_fidelite"]  = client.points_fidelite
        data["niveau_fidelite"]  = client.niveau_fidelite
        return Response(data, status=201)

    @action(detail=True, methods=["post"])
    def whatsapp_consent(self, request, pk=None):
        client = self.get_object()
        opt_in = bool(request.data.get("opt_in", False))
        now = timezone.now()
        client.whatsapp_opt_in = opt_in
        if opt_in:
            client.whatsapp_opt_in_at = now
        else:
            client.whatsapp_opt_out_at = now
        client.save(update_fields=["whatsapp_opt_in", "whatsapp_opt_in_at", "whatsapp_opt_out_at"])
        log_sensitive_action(
            action="admin_action",
            utilisateur=request.user,
            agence=request.user.agence,
            cible_type="client",
            cible_id=client.id,
            details={"event": "whatsapp_consent", "opt_in": opt_in},
            ip=request.META.get("REMOTE_ADDR"),
        )
        return Response({"client_id": str(client.id), "whatsapp_opt_in": client.whatsapp_opt_in})


# ─── Fournisseurs ─────────────────────────────────────────────────────────────
class FournisseurViewSet(AgenceFilterMixin, viewsets.ModelViewSet):
    queryset = Fournisseur.objects.select_related("agence").filter(actif=True).order_by("nom")
    serializer_class = FournisseurSerializer
    search_fields = ["nom", "code", "ville"]

    def perform_create(self, serializer):
        serializer.save(
            code=f"FRN-{Fournisseur.objects.count()+1:04d}",
            agence=self.request.user.agence,
        )

    @action(detail=True, methods=["get"])
    def historique(self, request, pk=None):
        """Historique complet : réceptions + paiements avec solde."""
        fournisseur = self.get_object()
        from achats.models import CommandeAchat
        from achats.serializers import CommandeAchatSerializer

        commandes = CommandeAchat.objects.filter(
            fournisseur=fournisseur
        ).order_by("-date_commande")

        paiements = PaiementFournisseur.objects.filter(
            fournisseur=fournisseur
        ).order_by("-date")

        total_receptions = sum(
            c.total_ttc for c in commandes.filter(statut__in=["receptionnee", "partielle"])
        )
        total_paiements = sum(p.montant for p in paiements)
        solde = float(total_receptions - total_paiements)

        return Response({
            "fournisseur":      FournisseurSerializer(fournisseur).data,
            "solde":            solde,
            "total_receptions": float(total_receptions),
            "total_paiements":  float(total_paiements),
            "commandes":        CommandeAchatSerializer(commandes, many=True).data,
            "paiements":        PaiementFournisseurSerializer(paiements, many=True).data,
        })

    @action(detail=True, methods=["get"])
    def commandes_impayees(self, request, pk=None):
        """
        Retourne les commandes non entièrement payées.
        Utilise l'encours fournisseur (source de vérité) et une allocation
        FIFO sur les commandes, du plus ancien au plus récent.
        """
        fournisseur = self.get_object()
        from achats.models import CommandeAchat

        # 1. Commandes réceptionnées ou en cours, de la plus ancienne à la plus récente
        commandes = list(CommandeAchat.objects.filter(
            fournisseur=fournisseur,
            statut__in=["receptionnee", "partielle", "envoyee"],
        ).order_by("date_commande"))

        if not commandes:
            return Response([])

        # 2. Total de tous les paiements déjà effectués à ce fournisseur
        total_paiements = PaiementFournisseur.objects.filter(
            fournisseur=fournisseur
        ).aggregate(total=models.Sum("montant"))["total"] or Decimal("0")

        # 3. Allocation FIFO : imputer les paiements sur les commandes les plus anciennes
        budget_restant = total_paiements
        result = []

        for c in commandes:
            montant_cmd = c.total_ttc
            if budget_restant >= montant_cmd:
                # Commande entièrement payée — ne pas l'inclure
                budget_restant -= montant_cmd
            else:
                deja_paye = budget_restant
                restant   = montant_cmd - deja_paye
                budget_restant = Decimal("0")
                result.append({
                    "id":        str(c.id),
                    "numero":    c.numero,
                    "date":      c.date_commande.isoformat(),
                    "statut":    c.statut,
                    "total_ht":  float(c.total_ht),
                    "total_ttc": float(montant_cmd),
                    "deja_paye": float(deja_paye),
                    "restant":   float(restant),
                })

        return Response(result)

    @action(detail=True, methods=["post"])
    def payer(self, request, pk=None):
        """Enregistrer un paiement fournisseur avec solde avant/après."""
        fournisseur  = self.get_object()
        montant      = request.data.get("montant")
        mode         = request.data.get("mode", "virement")
        reference    = request.data.get("reference", "")
        notes        = request.data.get("notes", "")
        cmd_numero   = request.data.get("commande_numero", "")

        if not montant:
            return Response({"error": "Montant obligatoire."}, status=400)
        try:
            montant = Decimal(str(montant))
            if montant <= 0:
                return Response({"error": "Le montant doit être positif."}, status=400)
        except Exception:
            return Response({"error": "Montant invalide."}, status=400)

        from tresorerie.models import SessionCaisse, MouvementCaisse
        from tresorerie.views import maj_totaux_session

        encours_avant = fournisseur.encours
        count = PaiementFournisseur.objects.count() + 1

        with transaction.atomic():
            paiement = PaiementFournisseur.objects.create(
                numero=f"PAF-{count:04d}",
                fournisseur=fournisseur,
                mode=mode,
                montant=montant,
                reference=reference or cmd_numero,
                notes=notes + (f" [Cmd: {cmd_numero}]" if cmd_numero and not notes else ""),
                utilisateur=request.user,
                agence=request.user.agence,
            )
            # Réduire encours (peut devenir négatif si paiement anticipé)
            fournisseur.encours = fournisseur.encours - montant
            fournisseur.save(update_fields=["encours"])

            session = SessionCaisse.objects.filter(
                agence=request.user.agence, statut="ouverte"
            ).first()
            libelle = f"Paiement {fournisseur.nom}"
            if cmd_numero: libelle += f" – {cmd_numero}"
            if notes:      libelle += f" – {notes}"

            MouvementCaisse.objects.create(
                session=session,
                type="achat",
                mode=mode,
                libelle=libelle,
                montant=-montant,
                reference=reference or cmd_numero or paiement.numero,
                utilisateur=request.user,
                agence=request.user.agence,
            )
            if session:
                maj_totaux_session(session)

        data = PaiementFournisseurSerializer(paiement).data
        data["encours_avant"] = float(encours_avant)
        data["encours_apres"] = float(fournisseur.encours)
        return Response(data, status=201)


class PaiementFournisseurViewSet(AgenceFilterMixin, viewsets.ReadOnlyModelViewSet):
    queryset = PaiementFournisseur.objects.select_related(
        "fournisseur", "utilisateur", "agence"
    ).all()
    serializer_class = PaiementFournisseurSerializer
    filterset_fields = ["fournisseur", "mode"]
    search_fields    = ["numero", "fournisseur__nom", "reference"]


class PaiementClientViewSet(AgenceFilterMixin, viewsets.ReadOnlyModelViewSet):
    queryset = PaiementClient.objects.select_related(
        "client", "utilisateur", "agence"
    ).all()
    serializer_class = PaiementClientSerializer
    filterset_fields = ["client", "mode"]
    search_fields    = ["numero", "client__nom", "facture_numero"]


class WhatsAppTemplateViewSet(viewsets.ModelViewSet):
    queryset = WhatsAppTemplate.objects.all().order_by("code")
    serializer_class = WhatsAppTemplateSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        qs = super().get_queryset()
        if self.request.user.role != "administrateur":
            return qs.filter(actif=True)
        return qs


class ScheduledWhatsAppMessageViewSet(AgenceFilterMixin, viewsets.ReadOnlyModelViewSet):
    queryset = ScheduledWhatsAppMessage.objects.select_related("client", "template", "client__agence").all()
    serializer_class = ScheduledWhatsAppMessageSerializer
    filterset_fields = ["statut", "template", "client"]
    search_fields = ["client__nom", "template__code", "erreur"]


class AuditLogViewSet(AgenceFilterMixin, viewsets.ReadOnlyModelViewSet):
    queryset = AuditLog.objects.select_related("utilisateur", "agence").all()
    serializer_class = AuditLogSerializer
    filterset_fields = ["action", "utilisateur", "agence"]
    search_fields = ["cible_type", "cible_id", "request_id"]
