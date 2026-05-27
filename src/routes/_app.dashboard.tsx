import { createFileRoute } from "@tanstack/react-router";
import { TrendingUp, Receipt, AlertTriangle, Wallet, Boxes, ArrowUpRight } from "lucide-react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { StatCard } from "@/components/StatCard";
import { mockFactures, mockProduits, ventesParJour } from "@/lib/mock-data";
import { dateCourte, fcfa } from "@/lib/format";
import { useAuth } from "@/lib/auth-context";
import { Badge } from "@/components/ui/badge";
import { USE_MOCKS } from "@/lib/api";
import { useDashboard, useFactures, useProduits } from "@/hooks/useApi";

export const Route = createFileRoute("/_app/dashboard")({
  component: Dashboard,
});

function Dashboard() {
  const { user, agence } = useAuth();

  if (USE_MOCKS) return <DashboardMock user={user} agence={agence} />;
  return <DashboardReal user={user} agence={agence} />;
}

// ── Mode réel ─────────────────────────────────────────────────────────────────
function DashboardReal({ user, agence }: { user: any; agence: any }) {
  const { data, isLoading } = useDashboard(agence?.id);
  const { data: factures } = useFactures({ agence: agence?.id, statut: "validee" });

  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center text-muted-foreground">
        <span className="animate-pulse">Chargement du tableau de bord…</span>
      </div>
    );
  }

  const kpis = data ?? { ventes_jour: { total: 0, nb: 0 }, ventes_mois: { total: 0, nb: 0 }, ruptures: 0, alertes_stock: 0, clients_en_retard: 0, ventes_7j: [] };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-foreground">
            Bonjour {(user?.nom ?? "").split(" ")[0]} 👋
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Vue d'ensemble · <span className="font-medium text-foreground">{agence?.nom}</span> ·{" "}
            {new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })}
          </p>
        </div>
        <Badge variant="outline" className="border-success/30 bg-success/10 text-success text-xs">
          ● Connecté au backend Django
        </Badge>
      </header>

      <section className="kpi-grid">
        <StatCard label="CA aujourd'hui"   value={kpis.ventes_jour.total} format="fcfa" icon={TrendingUp} tone="primary" delta={{ value: 0, label: `${kpis.ventes_jour.nb} ticket(s)` }} />
        <StatCard label="CA ce mois"       value={kpis.ventes_mois.total} format="fcfa" icon={Receipt}    tone="info"    delta={{ value: 0, label: `${kpis.ventes_mois.nb} facture(s)` }} />
        <StatCard label="Articles en alerte" value={kpis.alertes_stock}   icon={AlertTriangle} tone="warning" />
        <StatCard label="Ruptures de stock"  value={kpis.ruptures}        icon={Wallet}        tone="success" />
      </section>

      <section className="grid gap-4 lg:grid-cols-3">
        <div className="surface-card p-5 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-semibold">Ventes — 7 derniers jours</h2>
              <p className="text-xs text-muted-foreground">Total TTC encaissé par jour</p>
            </div>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={kpis.ventes_7j} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                <defs>
                  <linearGradient id="g1" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0%" stopColor="oklch(0.55 0.18 262)" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="oklch(0.55 0.18 262)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="oklch(0.92 0.01 260)" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="jour" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} />
                <Tooltip formatter={(v: number) => [fcfa(v), "CA"]} />
                <Area type="monotone" dataKey="ttc" stroke="oklch(0.42 0.16 262)" strokeWidth={2.5} fill="url(#g1)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="surface-card p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-base font-semibold">Dernières factures</h2>
            <a href="/factures" className="flex items-center gap-1 text-xs font-medium text-primary hover:underline">
              Voir tout <ArrowUpRight className="h-3 w-3" />
            </a>
          </div>
          <ul className="divide-y divide-border">
            {(factures ?? []).slice(0, 5).map((f) => (
              <li key={f.id} className="flex items-center justify-between py-2">
                <div>
                  <div className="text-sm font-mono font-medium">{f.numero}</div>
                  <div className="text-xs text-muted-foreground">{f.client_nom}</div>
                </div>
                <span className="font-mono text-sm font-semibold">{fcfa(f.total_ttc)}</span>
              </li>
            ))}
            {(factures ?? []).length === 0 && (
              <li className="py-6 text-center text-sm text-muted-foreground">Aucune vente aujourd'hui.</li>
            )}
          </ul>
        </div>
      </section>
    </div>
  );
}

// ── Mode mock ─────────────────────────────────────────────────────────────────
function DashboardMock({ user, agence }: { user: any; agence: any }) {
  const ventesAgence = mockFactures.filter((f) => f.agence_id === agence?.id && f.statut === "validee");
  const caJour = ventesAgence.reduce((s, f) => s + f.total_ttc, 0);
  const alertes = mockProduits.filter((p) => p.agence_id === agence?.id && p.stock_actuel <= p.stock_minimum);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-foreground">
            Bonjour {(user?.nom ?? "").split(" ")[0]} 👋
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Vue d'ensemble · <span className="font-medium text-foreground">{agence?.nom}</span> ·{" "}
            {new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })}
          </p>
        </div>
        <Badge variant="outline" className="text-xs border-warning/40 bg-warning/10 text-warning-foreground">
          ⚠ Mode démo (données fictives)
        </Badge>
      </header>

      <section className="kpi-grid">
        <StatCard label="CA aujourd'hui"     value={caJour}          format="fcfa" icon={TrendingUp}  tone="primary" delta={{ value: 12.4, label: "vs hier" }} />
        <StatCard label="Tickets émis"       value={ventesAgence.length}           icon={Receipt}      tone="info"    delta={{ value: 8, label: "vs hier" }} />
        <StatCard label="Articles en alerte" value={alertes.length}                icon={AlertTriangle} tone="warning" />
        <StatCard label="Encaissements"      value={caJour * 0.78}   format="fcfa" icon={Wallet}       tone="success" delta={{ value: 5.2, label: "marge brute" }} />
      </section>

      <section className="grid gap-4 lg:grid-cols-3">
        <div className="surface-card p-5 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-semibold">Ventes — 7 derniers jours</h2>
              <p className="text-xs text-muted-foreground">Total TTC encaissé par jour</p>
            </div>
            <Badge variant="outline" className="font-mono">+18,4%</Badge>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={ventesParJour} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                <defs>
                  <linearGradient id="g1" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0%" stopColor="oklch(0.55 0.18 262)" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="oklch(0.55 0.18 262)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="oklch(0.92 0.01 260)" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="jour" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} />
                <Tooltip formatter={(v: number) => [fcfa(v), "CA"]} />
                <Area type="monotone" dataKey="ttc" stroke="oklch(0.42 0.16 262)" strokeWidth={2.5} fill="url(#g1)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="surface-card p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-base font-semibold">Stock critique</h2>
            <Badge variant="destructive" className="font-mono">{alertes.length}</Badge>
          </div>
          <ul className="divide-y divide-border">
            {alertes.slice(0, 6).map((p) => (
              <li key={p.id} className="flex items-center justify-between py-2.5">
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium">{p.nom}</div>
                  <div className="text-xs text-muted-foreground font-mono">{p.code}</div>
                </div>
                <span className="rounded-md bg-destructive/10 px-2 py-1 text-xs font-mono font-semibold text-destructive">
                  {p.stock_actuel} {p.unite}
                </span>
              </li>
            ))}
            {alertes.length === 0 && (
              <li className="py-6 text-center text-sm text-muted-foreground">Aucun article en alerte 🎉</li>
            )}
          </ul>
        </div>
      </section>

      <section className="surface-card overflow-hidden">
        <header className="flex items-center justify-between border-b border-border px-5 py-4">
          <div className="flex items-center gap-2">
            <Boxes className="h-4 w-4 text-muted-foreground" />
            <h2 className="font-display text-base font-semibold">Dernières factures</h2>
          </div>
          <a href="/factures" className="flex items-center gap-1 text-xs font-medium text-primary hover:underline">
            Voir tout <ArrowUpRight className="h-3 w-3" />
          </a>
        </header>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/30 text-left text-[11.5px] font-semibold uppercase tracking-wider text-muted-foreground">
                <th className="px-5 py-2.5">Numéro</th>
                <th className="px-5 py-2.5">Date</th>
                <th className="px-5 py-2.5">Client</th>
                <th className="px-5 py-2.5">Mode</th>
                <th className="px-5 py-2.5 text-right">Total TTC</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {ventesAgence.slice(0, 8).map((f) => (
                <tr key={f.id} className="transition-colors hover:bg-muted/30">
                  <td className="px-5 py-3 font-mono text-[13px] font-semibold">{f.numero}</td>
                  <td className="px-5 py-3 text-muted-foreground">{dateCourte(f.date_facture)}</td>
                  <td className="px-5 py-3">{f.client_nom}</td>
                  <td className="px-5 py-3 text-muted-foreground capitalize">{f.mode_paiement?.replace("_", " ")}</td>
                  <td className="px-5 py-3 text-right font-mono font-semibold">{fcfa(f.total_ttc)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <p className="text-center text-xs text-muted-foreground">
        Données de démonstration — définissez <code className="font-mono">VITE_USE_MOCKS=false</code> pour connecter Django.
      </p>
    </div>
  );
}
