from django.apps import AppConfig


class CoreConfig(AppConfig):
    name = 'core'

    def ready(self):
        """
        Connecte le signal post_migrate pour initialiser les ConfigParam par défaut.
        On évite l'accès direct à la BD dans ready() (RuntimeWarning Django).
        """
        from django.db.models.signals import post_migrate
        post_migrate.connect(_init_config_params, sender=self)


def _init_config_params(sender, **kwargs):
    """
    Appelé après chaque migrate. Crée les ConfigParam manquants sans écraser
    les valeurs existantes (get_or_create).
    """
    try:
        from core.models import ConfigParam
        defaults = [
            ("tva",         "19.25"),
            ("nom_societe", ""),
            ("telephone",   ""),
            ("adresse",     ""),
            ("devise",      "FCFA"),
        ]
        for cle, valeur in defaults:
            ConfigParam.objects.get_or_create(cle=cle, defaults={"valeur": valeur})
    except Exception:
        pass  # Silencieux si la table n'existe pas encore
