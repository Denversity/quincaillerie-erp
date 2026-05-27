from rest_framework import serializers
from .models import SessionCaisse, MouvementCaisse, Reglement


class SessionCaisseSerializer(serializers.ModelSerializer):
    utilisateur_nom = serializers.CharField(source="utilisateur.nom", read_only=True)
    agence_id       = serializers.UUIDField(source="agence.id",       read_only=True)
    # Solde espèces théorique en temps réel
    solde_theorique_especes = serializers.SerializerMethodField()

    class Meta:
        model  = SessionCaisse
        fields = ["id","numero","utilisateur_nom","agence","agence_id",
                  "ouverture_at","fermeture_at","fond_initial","fond_compte",
                  "total_especes","total_mobile","total_virement","total_cheque",
                  "ecart","motif_ecart","statut","solde_theorique_especes"]
        read_only_fields = ["id","numero","ouverture_at","agence","agence_id","utilisateur_nom",
                            "total_especes","total_mobile","total_virement","total_cheque",
                            "ecart","solde_theorique_especes"]

    def get_solde_theorique_especes(self, obj):
        mvts = list(obj.mouvements.all())
        entrees = sum(m.montant for m in mvts if m.mode == "especes" and m.montant > 0)
        sorties = abs(sum(m.montant for m in mvts if m.mode == "especes" and m.montant < 0))
        return float(obj.fond_initial + entrees - sorties)


class MouvementCaisseSerializer(serializers.ModelSerializer):
    utilisateur_nom = serializers.CharField(source="utilisateur.nom", read_only=True)
    agence_id       = serializers.UUIDField(source="agence.id",       read_only=True)
    session_id      = serializers.UUIDField(source="session.id",      read_only=True, allow_null=True)

    class Meta:
        model  = MouvementCaisse
        fields = ["id","date","session","session_id","type","mode","libelle",
                  "montant","reference","utilisateur_nom","agence_id"]
        read_only_fields = ["id","date","agence_id","session_id","utilisateur_nom"]


class ReglementSerializer(serializers.ModelSerializer):
    client_nom      = serializers.CharField(source="client.nom",      read_only=True)
    utilisateur_nom = serializers.CharField(source="utilisateur.nom", read_only=True)
    agence_id       = serializers.UUIDField(source="agence.id",       read_only=True)
    client_id       = serializers.UUIDField(source="client.id",       read_only=True)

    class Meta:
        model  = Reglement
        fields = ["id","numero","client","client_id","client_nom","facture_numero",
                  "date","mode","montant","utilisateur_nom","agence","agence_id","notes"]
        read_only_fields = ["id","numero","date","agence","agence_id","client_id","utilisateur_nom"]
