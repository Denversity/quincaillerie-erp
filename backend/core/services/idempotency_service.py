import hashlib
import json

from core.models import IdempotencyRequest


def build_fingerprint(payload):
    raw = json.dumps(payload or {}, sort_keys=True, separators=(",", ":"))
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


def get_cached_response(*, key, endpoint, agence):
    return IdempotencyRequest.objects.filter(cle=key, endpoint=endpoint, agence=agence).first()


def store_response(*, key, endpoint, payload, response_payload, status_code, user, agence):
    return IdempotencyRequest.objects.create(
        cle=key,
        endpoint=endpoint,
        fingerprint=build_fingerprint(payload),
        reponse=response_payload,
        statut_http=status_code,
        cree_par=user,
        agence=agence,
    )
