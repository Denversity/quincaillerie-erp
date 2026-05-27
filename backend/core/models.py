from django.contrib.auth.models import AbstractBaseUser, BaseUserManager, PermissionsMixin
from django.db import models
from django.utils import timezone
import uuid

class Agence(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    code = models.CharField(max_length=20, unique=True)
    nom = models.CharField(max_length=120)
    ville = models.CharField(max_length=80)
    telephone = models.CharField(max_length=30, blank=True)
    adresse = models.TextField(blank=True)
    actif = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["code"]
        verbose_name = "Agence"

    def __str__(self):
        return f"{self.code} – {self.nom}"


class UtilisateurManager(BaseUserManager):
    def create_user(self, login, password=None, **extra):
        if not login:
            raise ValueError("Le login est obligatoire")
        user = self.model(login=login, **extra)
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_superuser(self, login, password=None, **extra):
        extra.setdefault("role", "administrateur")
        extra.setdefault("is_staff", True)
        extra.setdefault("is_superuser", True)
        return self.create_user(login, password, **extra)


ROLE_CHOICES = [
    ("administrateur", "Administrateur"),
    ("responsable", "Responsable d'agence"),
    ("vendeur", "Vendeur / Caissier"),
    ("magasinier", "Magasinier"),
    ("livreur", "Livreur"),
]


class Utilisateur(AbstractBaseUser, PermissionsMixin):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    login = models.CharField(max_length=60, unique=True)
    nom = models.CharField(max_length=120)
    role = models.CharField(max_length=30, choices=ROLE_CHOICES, default="vendeur")
    agence = models.ForeignKey(Agence, on_delete=models.PROTECT, null=True, blank=True, related_name="utilisateurs")
    actif = models.BooleanField(default=True)
    is_staff = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    USERNAME_FIELD = "login"
    REQUIRED_FIELDS = ["nom"]
    objects = UtilisateurManager()

    class Meta:
        verbose_name = "Utilisateur"

    def __str__(self):
        return f"{self.nom} ({self.get_role_display()})"


CATEGORIE_CLIENT = [("particulier", "Particulier"), ("professionnel", "Professionnel"), ("revendeur", "Revendeur")]
NIVEAU_FIDELITE = [("Bronze", "Bronze"), ("Argent", "Argent"), ("Or", "Or"), ("Platine", "Platine")]


class Client(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    code = models.CharField(max_length=20, unique=True)
    nom = models.CharField(max_length=150)
    telephone = models.CharField(max_length=30, blank=True)
    email = models.EmailField(blank=True)
    adresse = models.TextField(blank=True)
    categorie = models.CharField(max_length=20, choices=CATEGORIE_CLIENT, default="particulier")
    plafond_credit = models.DecimalField(max_digits=12, decimal_places=0, default=0)
    solde_du = models.DecimalField(max_digits=12, decimal_places=0, default=0)
    points_fidelite = models.PositiveIntegerField(default=0)
    niveau_fidelite = models.CharField(max_length=10, choices=NIVEAU_FIDELITE, default="Bronze")
    whatsapp_opt_in = models.BooleanField(default=False)
    whatsapp_opt_in_at = models.DateTimeField(null=True, blank=True)
    whatsapp_opt_out_at = models.DateTimeField(null=True, blank=True)
    risque_credit = models.CharField(
        max_length=10,
        choices=[("faible", "Faible"), ("moyen", "Moyen"), ("eleve", "Eleve")],
        default="faible",
    )
    agence = models.ForeignKey(Agence, on_delete=models.PROTECT, related_name="clients")
    actif = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["nom"]

    def __str__(self):
        return f"{self.code} – {self.nom}"

    def mettre_a_jour_niveau(self):
        pts = self.points_fidelite
        if pts >= 5000: self.niveau_fidelite = "Platine"
        elif pts >= 1000: self.niveau_fidelite = "Or"
        elif pts >= 200: self.niveau_fidelite = "Argent"
        else: self.niveau_fidelite = "Bronze"


class Fournisseur(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    code = models.CharField(max_length=20, unique=True)
    nom = models.CharField(max_length=150)
    contact = models.CharField(max_length=100, blank=True)
    telephone = models.CharField(max_length=30, blank=True)
    email = models.EmailField(blank=True)
    ville = models.CharField(max_length=80, blank=True)
    delai_livraison_j = models.PositiveSmallIntegerField(default=7)
    encours = models.DecimalField(max_digits=12, decimal_places=0, default=0)
    agence = models.ForeignKey(Agence, on_delete=models.PROTECT, related_name="fournisseurs")
    actif = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["nom"]

    def __str__(self):
        return f"{self.code} – {self.nom}"


class ConfigParam(models.Model):
    """
    Paramètres globaux persistants en base de données.
    Clé-valeur simple — TVA, infos société, etc.
    """
    cle    = models.CharField(max_length=60, unique=True)
    valeur = models.TextField()

    class Meta:
        verbose_name = "Paramètre"

    def __str__(self):
        return f"{self.cle} = {self.valeur}"

    @classmethod
    def get(cls, cle: str, default=None):
        try:
            return cls.objects.get(cle=cle).valeur
        except cls.DoesNotExist:
            return default

    @classmethod
    def set(cls, cle: str, valeur):
        obj, _ = cls.objects.update_or_create(cle=cle, defaults={"valeur": str(valeur)})
        return obj


class PaiementClient(models.Model):
    """Règlement client lié à une ou plusieurs factures."""
    id          = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    numero      = models.CharField(max_length=30, unique=True)
    client      = models.ForeignKey("Client", on_delete=models.PROTECT, related_name="paiements")
    facture_numero = models.CharField(max_length=30, blank=True)
    date        = models.DateTimeField(auto_now_add=True)
    mode        = models.CharField(max_length=20, choices=[
        ("especes", "Espèces"), ("mobile_money", "Mobile Money"),
        ("virement", "Virement"), ("cheque", "Chèque"),
    ])
    montant     = models.DecimalField(max_digits=12, decimal_places=0)
    notes       = models.TextField(blank=True)
    utilisateur = models.ForeignKey("Utilisateur", on_delete=models.PROTECT)
    agence      = models.ForeignKey("Agence", on_delete=models.PROTECT, related_name="paiements_clients")

    class Meta:
        ordering = ["-date"]

    def __str__(self):
        return f"{self.numero} – {self.client.nom} – {self.montant} FCFA"


class PaiementFournisseur(models.Model):
    id          = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    numero      = models.CharField(max_length=30, unique=True)
    fournisseur = models.ForeignKey(Fournisseur, on_delete=models.PROTECT, related_name="paiements")
    date        = models.DateTimeField(auto_now_add=True)
    mode        = models.CharField(max_length=20, choices=[
        ("especes","Espèces"),("mobile_money","Mobile Money"),
        ("virement","Virement"),("cheque","Chèque"),
    ])
    montant     = models.DecimalField(max_digits=12, decimal_places=0)
    reference   = models.CharField(max_length=60, blank=True)
    notes       = models.TextField(blank=True)
    utilisateur = models.ForeignKey(Utilisateur, on_delete=models.PROTECT)
    agence      = models.ForeignKey(Agence, on_delete=models.PROTECT, related_name="paiements_fournisseurs")

    class Meta:
        ordering = ["-date"]

    def __str__(self):
        return f"{self.numero} – {self.fournisseur.nom} – {self.montant} FCFA"


class IdempotencyRequest(models.Model):
    """
    Enregistre les requêtes critiques traitées afin d'éviter les doublons
    (utile notamment pour synchronisation hors-ligne et retries réseau).
    """
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    cle = models.CharField(max_length=80)
    endpoint = models.CharField(max_length=120)
    fingerprint = models.CharField(max_length=128, blank=True)
    statut_http = models.PositiveSmallIntegerField(default=201)
    reponse = models.JSONField(default=dict, blank=True)
    cree_par = models.ForeignKey("Utilisateur", on_delete=models.PROTECT, related_name="idempotency_requests")
    agence = models.ForeignKey("Agence", on_delete=models.PROTECT, related_name="idempotency_requests")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["cle", "endpoint", "agence"], name="uniq_idempotency_per_endpoint_agence")
        ]
        ordering = ["-created_at"]


class CreditLedgerEntry(models.Model):
    TYPE_ENTREE = [
        ("vente_credit", "Vente a credit"),
        ("paiement", "Paiement"),
        ("ajustement", "Ajustement"),
        ("avoir", "Avoir"),
        ("consommation_avoir", "Consommation avoir"),
    ]
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    client = models.ForeignKey("Client", on_delete=models.PROTECT, related_name="credit_entries")
    type_entree = models.CharField(max_length=20, choices=TYPE_ENTREE)
    montant = models.DecimalField(max_digits=12, decimal_places=0)
    solde_avant = models.DecimalField(max_digits=12, decimal_places=0)
    solde_apres = models.DecimalField(max_digits=12, decimal_places=0)
    reference = models.CharField(max_length=60, blank=True)
    note = models.CharField(max_length=255, blank=True)
    utilisateur = models.ForeignKey("Utilisateur", on_delete=models.PROTECT)
    agence = models.ForeignKey("Agence", on_delete=models.PROTECT, related_name="credit_entries")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]


class CreditPaymentAllocation(models.Model):
    """
    Ventilation des paiements sur les factures a credit (FIFO).
    """
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    paiement = models.ForeignKey("PaiementClient", on_delete=models.CASCADE, related_name="allocations")
    facture_numero = models.CharField(max_length=30)
    montant_alloue = models.DecimalField(max_digits=12, decimal_places=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created_at"]


class AuditLog(models.Model):
    ACTIONS_SENSIBLES = [
        ("connexion", "Connexion"),
        ("annulation_vente", "Annulation vente"),
        ("validation_remise", "Validation remise"),
        ("validation_pin", "Validation PIN"),
        ("admin_action", "Action administrateur"),
    ]
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    action = models.CharField(max_length=40, choices=ACTIONS_SENSIBLES)
    cible_type = models.CharField(max_length=40, blank=True)
    cible_id = models.CharField(max_length=60, blank=True)
    details = models.JSONField(default=dict, blank=True)
    request_id = models.CharField(max_length=64, blank=True)
    ip = models.GenericIPAddressField(null=True, blank=True)
    utilisateur = models.ForeignKey("Utilisateur", on_delete=models.PROTECT, null=True, blank=True)
    agence = models.ForeignKey("Agence", on_delete=models.PROTECT, null=True, blank=True, related_name="audit_logs")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]


class WhatsAppTemplate(models.Model):
    TYPE_TEMPLATE = [
        ("relance_credit", "Relance credit"),
        ("fidelite", "Notification fidelite"),
        ("devis", "Message devis"),
        ("rapport_hebdo", "Rapport hebdomadaire"),
    ]
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    code = models.CharField(max_length=60, unique=True)
    type_template = models.CharField(max_length=20, choices=TYPE_TEMPLATE)
    langue = models.CharField(max_length=10, default="fr")
    contenu = models.TextField()
    actif = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)


class ScheduledWhatsAppMessage(models.Model):
    STATUT = [
        ("pending", "En attente"),
        ("sent", "Envoye"),
        ("failed", "Echec"),
        ("cancelled", "Annule"),
    ]
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    client = models.ForeignKey("Client", on_delete=models.PROTECT, related_name="scheduled_messages")
    template = models.ForeignKey("WhatsAppTemplate", on_delete=models.PROTECT, related_name="scheduled_messages")
    payload = models.JSONField(default=dict, blank=True)
    canal = models.CharField(max_length=20, default="whatsapp")
    statut = models.CharField(max_length=10, choices=STATUT, default="pending")
    tentative_count = models.PositiveSmallIntegerField(default=0)
    erreur = models.CharField(max_length=255, blank=True)
    planned_for = models.DateTimeField(default=timezone.now)
    sent_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
