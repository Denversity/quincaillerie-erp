from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from django.db import transaction
from core.permissions import AgenceFilterMixin
from stock.views import creer_mouvement
from .models import CommandeAchat, Reception, LigneReception
from .serializers import CommandeAchatSerializer, ReceptionSerializer


class CommandeAchatViewSet(AgenceFilterMixin, viewsets.ModelViewSet):
    queryset = CommandeAchat.objects.select_related(
        "fournisseur", "utilisateur", "agence"
    ).prefetch_related("lignes__produit").order_by("-date_commande")

    serializer_class = CommandeAchatSerializer
    filterset_fields = ["statut", "fournisseur"]
    search_fields    = ["numero", "fournisseur__nom"]

    def perform_create(self, serializer):
        serializer.save(
            utilisateur=self.request.user,
            agence=self.request.user.agence,
        )

    @action(detail=True, methods=["post"])
    def receptionner(self, request, pk=None):
        commande  = self.get_object()
        # Le frontend envoie { quantites: { "ligne_id_uuid": nombre, ... } }
        quantites = request.data.get("quantites", {})

        with transaction.atomic():
            count     = Reception.objects.count() + 1
            reception = Reception.objects.create(
                numero=f"RCP-{count:04d}",
                commande=commande,
                utilisateur=request.user,
                agence=commande.agence,
            )
            for ligne in commande.lignes.select_related("produit").all():
                # Chercher la quantité par l'UUID de la ligne (string)
                key = str(ligne.id)
                if key in quantites:
                    qte = float(quantites[key])
                else:
                    # Par défaut : réceptionner le reste non reçu
                    qte = float(ligne.quantite) - float(ligne.quantite_recue)

                if qte <= 0:
                    continue

                LigneReception.objects.create(
                    reception=reception,
                    produit=ligne.produit,
                    designation=ligne.designation,
                    quantite=qte,
                )
                creer_mouvement(
                    ligne.produit, "entree", qte,
                    f"Réception {reception.numero}",
                    request.user, commande.agence, reception.numero,
                )
                ligne.quantite_recue = float(ligne.quantite_recue) + qte
                ligne.save()

            # Mettre à jour le statut de la commande
            commande.refresh_from_db()
            total = sum(float(l.quantite)        for l in commande.lignes.all())
            recue = sum(float(l.quantite_recue)  for l in commande.lignes.all())
            if recue >= total:
                commande.statut = "receptionnee"
            elif recue > 0:
                commande.statut = "partielle"
            commande.save()

        return Response(ReceptionSerializer(reception).data)


class ReceptionViewSet(AgenceFilterMixin, viewsets.ReadOnlyModelViewSet):
    queryset = Reception.objects.select_related(
        "commande", "utilisateur", "agence"
    ).prefetch_related("lignes__produit").order_by("-date_reception")
    serializer_class = ReceptionSerializer
