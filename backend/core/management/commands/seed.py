from django.core.management.base import BaseCommand
from django.db import transaction

class Command(BaseCommand):
    help = "Peuple la base avec des données de test (quincaillerie)"

    def handle(self, *args, **options):
        with transaction.atomic():
            self._create_data()
        self.stdout.write(self.style.SUCCESS("Base peuplée avec succès."))

    def _create_data(self):
        from core.models import Agence, Utilisateur, Client, Fournisseur
        from produits.models import Categorie, Produit

        ag1, _ = Agence.objects.get_or_create(code="DLA-01", defaults={"nom": "Quincaillerie Centrale – Douala", "ville": "Douala"})

        cats = {}
        for nom in ["Outillage","Plomberie","Électricité","Peinture","Visserie","Quincaillerie"]:
            c, _ = Categorie.objects.get_or_create(nom=nom)
            cats[nom] = c

        produits_data = [
            ("ART-1001","Marteau charpentier 500g","Outillage","pce",2500,3500,20),
            ("ART-1002","Tournevis cruciforme PH2","Outillage","pce",800,1200,35),
            ("ART-1003","Clé à molette 250mm","Outillage","pce",3500,5000,12),
            ("ART-1004","Tube PVC Ø32 (3m)","Plomberie","pce",1800,2750,45),
            ("ART-1005","Coude PVC 90° Ø32","Plomberie","pce",250,450,80),
            ("ART-1006","Robinet laiton 1/2 pouce","Plomberie","pce",2800,4200,15),
            ("ART-1007","Câble électrique 2.5mm²","Électricité","m",550,850,200),
            ("ART-1008","Disjoncteur 16A bipolaire","Électricité","pce",3200,4800,8),
            ("ART-1009","Ampoule LED 9W E27","Électricité","pce",600,900,60),
            ("ART-1010","Peinture acrylique blanche 5L","Peinture","pce",8500,12000,0),
            ("ART-1011","Vis bois 4x40 (boite 100)","Visserie","boite",1800,2800,25),
            ("ART-1012","Cadenas laiton 50mm","Quincaillerie","pce",3500,5200,10),
        ]
        for code,nom,cat_nom,unite,pa,pv,stock in produits_data:
            Produit.objects.get_or_create(code=code, defaults={"nom":nom,"categorie":cats[cat_nom],"unite":unite,"prix_achat":pa,"prix_vente":pv,"tva":19.25,"stock_actuel":stock,"stock_minimum":5,"agence":ag1})

        users = [
            ("admin","admin123","Administrateur","administrateur"),
            ("responsable","resp123","Ngono Jean – Responsable","responsable"),
            ("vendeur1","vend123","Mbarga Eric – Vendeur","vendeur"),
            ("magasinier","maga123","Atangana Paul – Magasinier","magasinier"),
        ("livreur","livr123","Bello Hamidou – Livreur","livreur"),
        ]
        for login,pwd,nom,role in users:
            if not Utilisateur.objects.filter(login=login).exists():
                Utilisateur.objects.create_user(login=login,password=pwd,nom=nom,role=role,agence=ag1)
                self.stdout.write(f"  Utilisateur: {login} / {pwd}")

        clients_data = [
            ("CLI-0001","Entreprise Mballa BTP","professionnel","+237 690 11 22 33",500000),
            ("CLI-0002","Ngono Marie","particulier","+237 677 44 55 66",0),
            ("CLI-0003","Plomberie Express SARL","revendeur","+237 655 77 88 99",1500000),
        ]
        for code,nom,cat,tel,plafond in clients_data:
            Client.objects.get_or_create(code=code, defaults={"nom":nom,"categorie":cat,"telephone":tel,"plafond_credit":plafond,"agence":ag1})

        Fournisseur.objects.get_or_create(code="FRN-0001", defaults={"nom":"CIMENCAM Distribution","ville":"Douala","telephone":"+237 233 40 00 00","delai_livraison_j":3,"agence":ag1})
        Fournisseur.objects.get_or_create(code="FRN-0002", defaults={"nom":"ACTARIS Cameroun","ville":"Yaoundé","telephone":"+237 222 22 11 11","delai_livraison_j":7,"agence":ag1})
