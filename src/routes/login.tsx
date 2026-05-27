import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Wrench, Loader2, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/lib/auth-context";
import { DEFAULT_ROLE_MATRIX } from "@/lib/permissions";
import { toast } from "sonner";

export const Route = createFileRoute("/login")({
  component: LoginPage,
});

const DEMO_ACCOUNTS = [
  { login: "admin",       password: "admin123", role: "Administrateur" },
  { login: "responsable", password: "resp123",  role: "Responsable" },
  { login: "vendeur1",    password: "vend123",  role: "Vendeur" },
  { login: "magasinier",  password: "maga123",  role: "Magasinier" },
  { login: "livreur",     password: "livr123",  role: "Livreur" },
];

// Page d'accueil par rôle
const ROLE_HOME: Record<string, string> = {
  administrateur: "/dashboard",
  responsable:    "/dashboard",
  vendeur:        "/caisse",
  magasinier:     "/stock",
  livreur:        "/factures",
};

function getHomeForRole(role: string, matrix: Record<string, string[]>): string {
  // Vérifier les permissions réelles de la matrice
  const perms = matrix[role] ?? [];
  if (perms.includes("dashboard.view")) return "/dashboard";
  if (perms.includes("ventes.create"))  return "/caisse";
  if (perms.includes("stock.view"))     return "/stock";
  if (perms.includes("factures.view"))  return "/factures";
  return "/dashboard";
}

function LoginPage() {
  const { login, user, matrix } = useAuth();
  const navigate = useNavigate();
  const [identifiant, setIdentifiant] = useState("admin");
  const [mdp, setMdp] = useState("admin123");
  const [loading, setLoading] = useState(false);

  // Si déjà connecté → rediriger vers la bonne page
  useEffect(() => {
    if (user) {
      const home = getHomeForRole(user.role, matrix as any);
      navigate({ to: home as "/" });
    }
  }, [user]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await login(identifiant, mdp);
      // La redirection se fait via useEffect ci-dessus quand user est mis à jour
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      {/* ── Côté visuel ────────────────────────────────────────────────────── */}
      <div className="relative hidden overflow-hidden bg-sidebar text-sidebar-foreground lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.18]"
          style={{
            backgroundImage:
              "radial-gradient(circle at 1px 1px, oklch(0.7 0.16 262) 1px, transparent 0)",
            backgroundSize: "24px 24px",
          }}
        />
        <div className="absolute -right-32 -top-32 h-96 w-96 rounded-full bg-primary/30 blur-3xl" />
        <div className="absolute -bottom-40 -left-20 h-96 w-96 rounded-full bg-accent/30 blur-3xl" />

        <div className="relative z-10 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-sidebar-primary text-sidebar-primary-foreground shadow-lg">
            <Wrench className="h-6 w-6" />
          </div>
          <div>
            <div className="font-display text-lg font-bold">PGI Quincaillerie</div>
            <div className="text-xs uppercase tracking-[0.18em] text-sidebar-foreground/60">
              Édition agences · v2.1
            </div>
          </div>
        </div>

        <div className="relative z-10 max-w-md space-y-6">
          <h1 className="font-display text-4xl font-bold leading-tight">
            Pilotez votre quincaillerie<br />avec la précision d'un atelier.
          </h1>
          <p className="text-sidebar-foreground/70">
            Ventes au comptoir, stock multi-emplacements, crédit clients,
            achats fournisseurs. Conçu pour grandir avec votre réseau.
          </p>
          <div className="grid gap-3 pt-2 text-sm">
            {[
              "Caisse rapide avec gestion des remises",
              "Multi-agences prêt à l'emploi",
              "Rôles & permissions granulaires",
            ].map((t) => (
              <div key={t} className="flex items-center gap-2.5 text-sidebar-foreground/85">
                <div className="flex h-5 w-5 items-center justify-center rounded-full bg-sidebar-primary/25">
                  <ShieldCheck className="h-3 w-3 text-sidebar-primary-foreground" />
                </div>
                {t}
              </div>
            ))}
          </div>
        </div>

        <div className="relative z-10 text-xs text-sidebar-foreground/50">
          © 2026 — PGI Quincaillerie, Douala
        </div>
      </div>

      {/* ── Formulaire ─────────────────────────────────────────────────────── */}
      <div className="flex items-center justify-center bg-background p-6">
        <div className="w-full max-w-sm space-y-6">
          {/* Logo mobile */}
          <div className="lg:hidden flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <Wrench className="h-5 w-5" />
            </div>
            <span className="font-display text-lg font-bold">PGI Quincaillerie</span>
          </div>

          <div>
            <h2 className="font-display text-2xl font-bold text-foreground">Connexion</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Entrez vos identifiants pour accéder à votre poste.
            </p>
          </div>

          <form onSubmit={submit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="login">Identifiant</Label>
              <Input
                id="login"
                value={identifiant}
                onChange={(e) => setIdentifiant(e.target.value)}
                autoFocus
                autoComplete="username"
                disabled={loading}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="mdp">Mot de passe</Label>
              <Input
                id="mdp"
                type="password"
                value={mdp}
                onChange={(e) => setMdp(e.target.value)}
                autoComplete="current-password"
                disabled={loading}
              />
            </div>
            <Button
              type="submit"
              className="h-11 w-full cursor-pointer text-[15px]"
              disabled={loading}
            >
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {loading ? "Connexion en cours…" : "Se connecter"}
            </Button>
          </form>

          {/* Comptes de démonstration */}
          <div className="rounded-lg border border-dashed border-border bg-muted/40 p-3 space-y-2">
            <p className="text-xs font-semibold text-foreground">Comptes disponibles :</p>
            <div className="space-y-1">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.login}
                  type="button"
                  onClick={() => { setIdentifiant(acc.login); setMdp(acc.password); }}
                  className="w-full cursor-pointer text-left rounded px-2 py-1 text-xs hover:bg-muted transition-colors flex items-center justify-between"
                >
                  <span>
                    <code className="font-mono font-semibold">{acc.login}</code>
                    {" / "}
                    <code className="font-mono">{acc.password}</code>
                  </span>
                  <span className="text-muted-foreground">{acc.role}</span>
                </button>
              ))}
            </div>
            <p className="text-[10px] text-muted-foreground">Cliquez sur un compte pour le sélectionner.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
