import { Lock } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { ROLE_LABELS, type Permission } from "@/lib/permissions";

export function PermissionGate({
  perm,
  children,
}: {
  perm: Permission;
  children: React.ReactNode;
}) {
  const { can, user } = useAuth();
  if (can(perm)) return <>{children}</>;
  return (
    <div className="mx-auto mt-12 max-w-md rounded-lg border border-border bg-surface p-8 text-center">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-warning/15 text-warning-foreground">
        <Lock className="h-5 w-5" />
      </div>
      <h2 className="mt-4 font-display text-lg font-semibold">Accès restreint</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        Votre rôle <strong>{user ? ROLE_LABELS[user.role] : ""}</strong> ne dispose pas de
        la permission <code className="rounded bg-muted px-1 text-[12px]">{perm}</code>.
      </p>
      <p className="mt-1 text-xs text-muted-foreground">
        Contactez un administrateur pour obtenir l'accès.
      </p>
    </div>
  );
}
