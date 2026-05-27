from django.db import migrations, models
import django.db.models.deletion
import uuid


class Migration(migrations.Migration):

    dependencies = [
        ("core", "0002_paiementfournisseur"),
    ]

    operations = [
        # ConfigParam — TVA et paramètres persistants
        migrations.CreateModel(
            name="ConfigParam",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False)),
                ("cle",    models.CharField(max_length=60, unique=True, verbose_name="Clé")),
                ("valeur", models.TextField(verbose_name="Valeur")),
            ],
            options={"verbose_name": "Paramètre"},
        ),
        # PaiementClient — paiements directs clients
        migrations.CreateModel(
            name="PaiementClient",
            fields=[
                ("id",             models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)),
                ("numero",         models.CharField(max_length=30, unique=True)),
                ("facture_numero", models.CharField(max_length=30, blank=True)),
                ("date",           models.DateTimeField(auto_now_add=True)),
                ("mode",           models.CharField(max_length=20, choices=[
                    ("especes", "Espèces"), ("mobile_money", "Mobile Money"),
                    ("virement", "Virement"), ("cheque", "Chèque"),
                ])),
                ("montant", models.DecimalField(max_digits=12, decimal_places=0)),
                ("notes",   models.TextField(blank=True)),
                ("agence",  models.ForeignKey(
                    on_delete=django.db.models.deletion.PROTECT,
                    related_name="paiements_clients",
                    to="core.agence",
                )),
                ("client", models.ForeignKey(
                    on_delete=django.db.models.deletion.PROTECT,
                    related_name="paiements",
                    to="core.client",
                )),
                ("utilisateur", models.ForeignKey(
                    on_delete=django.db.models.deletion.PROTECT,
                    to="core.utilisateur",
                )),
            ],
            options={"ordering": ["-date"]},
        ),
    ]
