from core.models import AuditLog


def log_sensitive_action(*, action, utilisateur=None, agence=None, cible_type="", cible_id="", details=None, request_id="", ip=None):
    AuditLog.objects.create(
        action=action,
        utilisateur=utilisateur,
        agence=agence,
        cible_type=cible_type,
        cible_id=str(cible_id or ""),
        details=details or {},
        request_id=request_id or "",
        ip=ip,
    )
