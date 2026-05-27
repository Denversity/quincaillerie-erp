from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from django.db import transaction
from django.utils import timezone
from core.permissions import AgenceFilterMixin
from produits.models import Produit
from .models import MouvementStock, TransfertStock, Inventaire, LigneInventaire
from .serializers import MouvementStockSerializer, TransfertStockSerializer, InventaireSerializer

def creer_mouvement(produit, type_mvt, quantite, motif, utilisateur, agence, reference=""):
    from decimal import Decimal
    stock_avant = produit.stock_actuel
    stock_apres = stock_avant + Decimal(str(quantite))
    quantite    = Decimal(str(quantite))
    MouvementStock.objects.create(
        produit=produit, type=type_mvt, quantite=quantite,
        stock_avant=stock_avant, stock_apres=stock_apres,
        motif=motif, reference=reference,
        utilisateur=utilisateur, agence=agence
    )
    produit.stock_actuel = stock_apres
    produit.save(update_fields=["stock_actuel"])

class MouvementStockViewSet(AgenceFilterMixin, viewsets.ReadOnlyModelViewSet):
    queryset = MouvementStock.objects.select_related("produit", "utilisateur", "agence").all()
    serializer_class = MouvementStockSerializer
    filterset_fields = ["produit", "type", "agence"]
    search_fields = ["produit__nom", "produit__code", "motif", "reference"]
    ordering_fields = ["date"]

    @action(detail=False, methods=["post"])
    def ajuster(self, request):
        """Ajustement manuel de stock. Body: {produit_id, quantite (nouveau stock reel), motif}"""
        import uuid as uuid_lib
        produit_id   = request.data.get("produit_id")
        nouvelle_qte = request.data.get("quantite")
        motif        = request.data.get("motif", "Ajustement manuel")

        if not produit_id:
            return Response({"error": "produit_id obligatoire"}, status=400)
        if nouvelle_qte is None:
            return Response({"error": "quantite obligatoire"}, status=400)

        try:
            produit = Produit.objects.get(pk=uuid_lib.UUID(str(produit_id)))
        except Produit.DoesNotExist:
            return Response({"error": "Produit introuvable"}, status=404)
        except (ValueError, AttributeError):
            return Response({"error": "produit_id invalide"}, status=400)

        try:
            nq = float(nouvelle_qte)
        except (TypeError, ValueError):
            return Response({"error": "quantite invalide"}, status=400)

        delta = nq - float(produit.stock_actuel)
        if delta == 0:
            return Response({"stock_actuel": float(produit.stock_actuel), "message": "Stock inchange"})

        with transaction.atomic():
            creer_mouvement(produit, "ajustement", delta, motif, request.user, produit.agence)
        produit.refresh_from_db()
        return Response({"stock_actuel": float(produit.stock_actuel), "delta": delta})

class TransfertStockViewSet(viewsets.ModelViewSet):
    queryset = TransfertStock.objects.select_related("agence_source","agence_dest","utilisateur").prefetch_related("lignes__produit").all()
    serializer_class = TransfertStockSerializer

    @action(detail=True, methods=["post"])
    def envoyer(self, request, pk=None):
        transfert = self.get_object()
        if transfert.statut != "brouillon":
            return Response({"error": "Seul un brouillon peut être envoyé"}, status=400)
        with transaction.atomic():
            for ligne in transfert.lignes.all():
                creer_mouvement(ligne.produit, "transfert_out", -ligne.quantite_demandee,
                    f"Transfert {transfert.numero} vers {transfert.agence_dest.nom}",
                    request.user, transfert.agence_source, transfert.numero)
                ligne.quantite_envoyee = ligne.quantite_demandee
                ligne.save()
            transfert.statut = "en_transit"
            transfert.date_envoi = timezone.now()
            transfert.save()
        return Response(TransfertStockSerializer(transfert).data)

    @action(detail=True, methods=["post"])
    def receptionner(self, request, pk=None):
        transfert = self.get_object()
        if transfert.statut not in ("en_transit", "recu_partiel"):
            return Response({"error": "Statut incompatible"}, status=400)
        quantites = request.data.get("quantites", {})  # {ligne_id: qte_recue}
        with transaction.atomic():
            for ligne in transfert.lignes.all():
                qte = quantites.get(str(ligne.id), ligne.quantite_envoyee)
                creer_mouvement(ligne.produit, "transfert_in", qte,
                    f"Réception transfert {transfert.numero}",
                    request.user, transfert.agence_dest, transfert.numero)
                ligne.quantite_recue = qte
                ligne.save()
            transfert.statut = "recu"
            transfert.date_reception = timezone.now()
            transfert.save()
        return Response(TransfertStockSerializer(transfert).data)

class InventaireViewSet(AgenceFilterMixin, viewsets.ModelViewSet):
    queryset = Inventaire.objects.select_related("utilisateur","agence").prefetch_related("lignes__produit").all()
    serializer_class = InventaireSerializer
    filterset_fields = ["statut", "type", "agence"]

    def perform_create(self, serializer):
        count = Inventaire.objects.count() + 1
        serializer.save(numero=f"INV-{count:04d}", utilisateur=self.request.user)

    @action(detail=True, methods=["post"])
    def valider(self, request, pk=None):
        inventaire = self.get_object()
        if inventaire.statut != "en_cours":
            return Response({"error": "Seul un inventaire en cours peut être validé"}, status=400)
        with transaction.atomic():
            for ligne in inventaire.lignes.filter(stock_compte__isnull=False):
                delta = ligne.stock_compte - ligne.stock_theorique
                if delta != 0:
                    creer_mouvement(ligne.produit, "inventaire", delta,
                        f"Inventaire {inventaire.numero}", request.user,
                        inventaire.agence, inventaire.numero)
            inventaire.statut = "valide"
            inventaire.date_cloture = timezone.now()
            inventaire.save()
        return Response(InventaireSerializer(inventaire).data)
