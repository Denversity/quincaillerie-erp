from django.contrib import admin
from django.urls import path, include
from rest_framework_simplejwt.views import TokenRefreshView, TokenBlacklistView
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from rest_framework_simplejwt.views import TokenObtainPairView
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView


# ─── JWT personnalisé : accepte "login" au lieu de "username" ─────────────────
class LoginTokenSerializer(TokenObtainPairSerializer):
    """
    Le modèle Utilisateur utilise USERNAME_FIELD = 'login'.
    Ce serializer accepte le champ 'login' dans le corps de la requête,
    ajoute des claims supplémentaires dans le token,
    et bloque les comptes désactivés (actif=False).
    """
    username_field = "login"

    def validate(self, attrs):
        data = super().validate(attrs)
        # Bloquer les comptes désactivés APRÈS authentification réussie
        if not self.user.actif:
            from rest_framework import serializers as drf_serializers
            raise drf_serializers.ValidationError(
                "Ce compte a été désactivé. Contactez l'administrateur."
            )
        return data

    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)
        token["login"]      = user.login
        token["nom"]        = user.nom
        token["role"]       = user.role
        token["agence_id"]  = str(user.agence_id) if user.agence_id else None
        return token


class LoginTokenView(TokenObtainPairView):
    serializer_class = LoginTokenSerializer


# ─── URLs ─────────────────────────────────────────────────────────────────────
urlpatterns = [
    path("admin/", admin.site.urls),

    # Auth JWT — accepte { "login": "...", "password": "..." }
    path("api/v1/auth/login/",   LoginTokenView.as_view(),      name="token_obtain"),
    path("api/v1/auth/refresh/", TokenRefreshView.as_view(),    name="token_refresh"),
    path("api/v1/auth/logout/",  TokenBlacklistView.as_view(),  name="token_blacklist"),

    # Modules métier
    path("api/v1/", include("core.urls")),
    path("api/v1/", include("produits.urls")),
    path("api/v1/", include("stock.urls")),
    path("api/v1/", include("ventes.urls")),
    path("api/v1/", include("achats.urls")),
    path("api/v1/", include("tresorerie.urls")),
    path("api/v1/", include("rapports.urls")),

    # Documentation
    path("api/schema/", SpectacularAPIView.as_view(),                              name="schema"),
    path("api/docs/",   SpectacularSwaggerView.as_view(url_name="schema"),         name="swagger"),
]
