from rest_framework import permissions


class IsAdminOrReadOnly(permissions.BasePermission):
    def has_permission(self, request, view):
        if request.method in permissions.SAFE_METHODS:
            return request.user.is_authenticated
        return request.user.is_authenticated and request.user.role == "administrateur"


class AgenceFilterMixin:
    """Filtre automatiquement les données par agence de l'utilisateur connecté
    sauf pour les administrateurs qui voient tout."""
    def get_queryset(self):
        qs = super().get_queryset()
        user = self.request.user
        if user.role != "administrateur" and user.agence_id:
            qs = qs.filter(agence=user.agence)
        return qs
