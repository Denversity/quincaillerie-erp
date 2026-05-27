import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import {
  BarChart3, TrendingUp, Users, Package, Wallet,
  Calendar, RefreshCw, ArrowUpRight,
} from "lucide-react";
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend,
} from "recharts";
import { toast } from "sonner";
import { fcfa } from "@/lib/format";
import { useAuth } from "@/lib/auth-context";
import { PermissionGate } from "@/components/PermissionGate";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  useRapportVentes, useRapportClients, useRapportSessions, useRapportStock,
} from "@/hooks/useApi";

export const Route = createFileRoute("/_app/rapports")({
  component: () => <PermissionGate perm="rapports.view"><RapportsContent /></PermissionGate>,
});

const COLORS = ["#3b82f6", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#06b6d4"];

function fmt(n: number) { return fcfa(n); }
function pct(v: number) { return `${v}%`; }

function KpiCard({ title, value, sub, color = "primary" }: { title: string; value: string; sub?: string; color?: string }) {
  return (
    <div className="surface-card p-4 flex flex-col gap-1">
      <div className="text-xs text-muted-foreground uppercase tracking-wider">{title}</div>
      <div className={`text-xl font-bold font-mono text-${color}`}>{value}</div>
      {sub && <div className="text-xs text-muted-foreground">{sub}</div>}
    </div>
  );
}

function RapportsContent() {
  const today      = new Date().toISOString().split("T")[0];
  const firstMonth = today.substring(0, 8) + "01";

  const [dateDebut, setDateDebut] = useState(firstMonth);
  const [dateFin,   setDateFin]   = useState(today);
  const [grouper,   setGrouper]   = useState("jour");
  const [activeTab, setActiveTab] = useState("ventes");

  const params = { date_debut: dateDebut, date_fin: dateFin, grouper_par: grouper };

  const { data: rapportVentes,  isLoading: lvt,  refetch: rvt  } = useRapportVentes(params);
  const { data: rapportClients, isLoading: lcli, refetch: rcli } = useRapportClients(params);
  const { data: rapportSessions,isLoading: lses, refetch: rses } = useRapportSessions(params);
  const { data: rapportStock,   isLoading: lstk, refetch: rstk } = useRapportStock();

  const refetchAll = () => { rvt(); rcli(); rses(); rstk(); toast.info("Données actualisées."); };

  return (
    <div className="space-y-5">
      {/* En-tête */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight flex items-center gap-2">
            <BarChart3 className="h-6 w-6 text-primary" /> Rapports & Analyses
          </h1>
          <p className="text-sm text-muted-foreground">Données en temps réel depuis la base de données</p>
        </div>
        <Button size="sm" variant="outline" className="cursor-pointer gap-1.5" onClick={refetchAll}>
          <RefreshCw className="h-4 w-4" /> Actualiser
        </Button>
      </div>

      {/* Filtres période */}
      <div className="surface-card p-4 flex flex-wrap items-end gap-4">
        <div className="flex items-center gap-2">
          <Calendar className="h-4 w-4 text-muted-foreground" />
          <span className="text-sm font-medium">Période :</span>
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Du</Label>
          <Input type="date" value={dateDebut} onChange={(e) => setDateDebut(e.target.value)} className="h-8 text-sm w-36" />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Au</Label>
          <Input type="date" value={dateFin} onChange={(e) => setDateFin(e.target.value)} className="h-8 text-sm w-36" />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Grouper par</Label>
          <Select value={grouper} onValueChange={setGrouper}>
            <SelectTrigger className="cursor-pointer h-8 text-sm w-28"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="jour">Jour</SelectItem>
              <SelectItem value="semaine">Semaine</SelectItem>
              <SelectItem value="mois">Mois</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="flex-wrap">
          <TabsTrigger value="ventes"   className="cursor-pointer gap-1.5"><TrendingUp  className="h-4 w-4" />Ventes & Marges</TabsTrigger>
          <TabsTrigger value="clients"  className="cursor-pointer gap-1.5"><Users       className="h-4 w-4" />Par client</TabsTrigger>
          <TabsTrigger value="sessions" className="cursor-pointer gap-1.5"><Wallet      className="h-4 w-4" />Par session</TabsTrigger>
          <TabsTrigger value="stock"    className="cursor-pointer gap-1.5"><Package     className="h-4 w-4" />Stock</TabsTrigger>
        </TabsList>

        {/* ── Onglet Ventes & Marges ─────────────────────────────────────── */}
        <TabsContent value="ventes" className="space-y-5 pt-4">
          {lvt ? (
            <div className="flex h-48 items-center justify-center animate-pulse text-muted-foreground">Chargement…</div>
          ) : rapportVentes ? (
            <>
              {/* KPIs */}
              <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 lg:grid-cols-6">
                <KpiCard title="CA TTC"     value={fmt(rapportVentes.totaux.ttc)} sub={`${rapportVentes.totaux.nb} factures`} />
                <KpiCard title="CA HT"      value={fmt(rapportVentes.totaux.ht)} />
                <KpiCard title="TVA"        value={fmt(rapportVentes.totaux.tva)} color="muted-foreground" />
                <KpiCard title="Marge brute" value={fmt(rapportVentes.totaux.marge_brute)} color="success" />
                <KpiCard
                  title="Taux de marge"
                  value={pct(rapportVentes.totaux.marge_pct)}
                  sub="sur CA HT"
                  color={rapportVentes.totaux.marge_pct >= 20 ? "success" : "destructive"}
                />
                <KpiCard title="Panier moyen" value={fmt(rapportVentes.totaux.nb ? rapportVentes.totaux.ttc / rapportVentes.totaux.nb : 0)} />
              </div>

              {/* Graphique évolution */}
              {rapportVentes.evolution?.length > 0 && (
                <div className="surface-card p-4">
                  <h3 className="font-display font-semibold mb-4">Évolution CA & Marge brute</h3>
                  <ResponsiveContainer width="100%" height={280}>
                    <AreaChart data={rapportVentes.evolution}>
                      <defs>
                        <linearGradient id="gradCA" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.15} />
                          <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                        </linearGradient>
                        <linearGradient id="gradMarge" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#10b981" stopOpacity={0.15} />
                          <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis dataKey="periode" tick={{ fontSize: 11 }} />
                      <YAxis tickFormatter={(v) => `${Math.round(v / 1000)}k`} tick={{ fontSize: 11 }} />
                      <Tooltip
                        formatter={(v: number, name: string) => [fmt(v), name === "ttc" ? "CA TTC" : name === "marge_brute" ? "Marge brute" : name]}
                        labelStyle={{ fontWeight: "bold" }}
                      />
                      <Legend />
                      <Area type="monotone" dataKey="ttc"         name="CA TTC"     stroke="#3b82f6" fill="url(#gradCA)"    strokeWidth={2} />
                      <Area type="monotone" dataKey="marge_brute" name="Marge brute" stroke="#10b981" fill="url(#gradMarge)" strokeWidth={2} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}

              {/* Par mode de paiement */}
              {rapportVentes.par_mode?.length > 0 && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="surface-card p-4">
                    <h3 className="font-display font-semibold mb-4">Répartition par mode de paiement</h3>
                    <ResponsiveContainer width="100%" height={200}>
                      <PieChart>
                        <Pie data={rapportVentes.par_mode} dataKey="total" nameKey="mode_paiement" cx="50%" cy="50%" outerRadius={80} label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}>
                          {rapportVentes.par_mode.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                        </Pie>
                        <Tooltip formatter={(v: number) => fmt(v)} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="surface-card p-4">
                    <h3 className="font-display font-semibold mb-3">Détail par mode</h3>
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="text-left text-xs uppercase text-muted-foreground border-b border-border">
                          <th className="pb-2">Mode</th>
                          <th className="pb-2 text-right">Total</th>
                          <th className="pb-2 text-right">Nb</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {rapportVentes.par_mode.map((m: any, i: number) => (
                          <tr key={m.mode_paiement} className="hover:bg-muted/20">
                            <td className="py-2 flex items-center gap-2">
                              <div className="h-2 w-2 rounded-full" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
                              <span className="capitalize">{m.mode_paiement?.replace("_", " ")}</span>
                            </td>
                            <td className="py-2 text-right font-mono">{fmt(m.total)}</td>
                            <td className="py-2 text-right text-muted-foreground">{m.nb}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="flex h-48 items-center justify-center text-muted-foreground">Aucune donnée disponible.</div>
          )}
        </TabsContent>

        {/* ── Onglet Par client ──────────────────────────────────────────── */}
        <TabsContent value="clients" className="space-y-5 pt-4">
          {lcli ? (
            <div className="flex h-48 items-center justify-center animate-pulse text-muted-foreground">Chargement…</div>
          ) : rapportClients?.par_client?.length ? (
            <>
              {/* Graphique top clients */}
              <div className="surface-card p-4">
                <h3 className="font-display font-semibold mb-4">Top clients — CA TTC</h3>
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart data={rapportClients.par_client.slice(0, 10)} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="hsl(var(--border))" />
                    <XAxis type="number" tickFormatter={(v) => `${Math.round(v / 1000)}k`} tick={{ fontSize: 11 }} />
                    <YAxis dataKey="client_nom" type="category" width={120} tick={{ fontSize: 11 }} />
                    <Tooltip formatter={(v: number, n: string) => [fmt(v), n === "total_ttc" ? "CA TTC" : "Marge brute"]} />
                    <Legend />
                    <Bar dataKey="total_ttc"   name="CA TTC"      fill="#3b82f6" radius={[0, 4, 4, 0]} />
                    <Bar dataKey="marge_brute" name="Marge brute" fill="#10b981" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* Tableau détaillé */}
              <div className="surface-card overflow-hidden">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/30 text-left text-[11.5px] font-semibold uppercase tracking-wider text-muted-foreground">
                      <th className="px-4 py-2.5">#</th>
                      <th className="px-4 py-2.5">Client</th>
                      <th className="px-4 py-2.5">Catégorie</th>
                      <th className="px-4 py-2.5 text-right">CA TTC</th>
                      <th className="px-4 py-2.5 text-right">Marge brute</th>
                      <th className="px-4 py-2.5 text-right">Marge %</th>
                      <th className="px-4 py-2.5 text-right">Solde dû</th>
                      <th className="px-4 py-2.5 text-center">Factures</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {rapportClients.par_client.map((c: any, i: number) => (
                      <tr key={c.client_id} className="hover:bg-muted/30">
                        <td className="px-4 py-2.5 text-muted-foreground text-xs">{i + 1}</td>
                        <td className="px-4 py-2.5">
                          <div className="font-medium">{c.client_nom}</div>
                          <div className="font-mono text-xs text-muted-foreground">{c.client_code}</div>
                        </td>
                        <td className="px-4 py-2.5 text-xs capitalize">{c.categorie}</td>
                        <td className="px-4 py-2.5 text-right font-mono font-semibold">{fmt(c.total_ttc)}</td>
                        <td className="px-4 py-2.5 text-right font-mono text-success">{fmt(c.marge_brute)}</td>
                        <td className="px-4 py-2.5 text-right">
                          <Badge variant="outline" className={`text-xs font-mono ${c.marge_pct >= 20 ? "border-success/30 text-success" : "border-amber-500/30 text-amber-600"}`}>
                            {c.marge_pct}%
                          </Badge>
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-xs">
                          {c.solde_du > 0 ? <span className="text-destructive">{fmt(c.solde_du)}</span> : <span className="text-success">—</span>}
                        </td>
                        <td className="px-4 py-2.5 text-center text-muted-foreground">{c.nb_factures}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <div className="flex h-48 items-center justify-center text-muted-foreground">Aucune donnée client sur cette période.</div>
          )}
        </TabsContent>

        {/* ── Onglet Par session ─────────────────────────────────────────── */}
        <TabsContent value="sessions" className="space-y-5 pt-4">
          {lses ? (
            <div className="flex h-48 items-center justify-center animate-pulse text-muted-foreground">Chargement…</div>
          ) : rapportSessions?.sessions?.length ? (
            <div className="surface-card overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/30 text-left text-[11.5px] font-semibold uppercase tracking-wider text-muted-foreground">
                    <th className="px-4 py-2.5">Session</th>
                    <th className="px-4 py-2.5">Caissier</th>
                    <th className="px-4 py-2.5">Ouverture</th>
                    <th className="px-4 py-2.5">Fermeture</th>
                    <th className="px-4 py-2.5 text-right">CA TTC</th>
                    <th className="px-4 py-2.5 text-right">Marge brute</th>
                    <th className="px-4 py-2.5 text-right">Marge %</th>
                    <th className="px-4 py-2.5 text-right">Écart</th>
                    <th className="px-4 py-2.5 text-center">Statut</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {rapportSessions.sessions.map((s: any) => (
                    <tr key={s.id} className="hover:bg-muted/30">
                      <td className="px-4 py-2.5 font-mono font-semibold text-xs">{s.numero}</td>
                      <td className="px-4 py-2.5">{s.utilisateur}</td>
                      <td className="px-4 py-2.5 text-xs text-muted-foreground">
                        {new Date(s.ouverture_at).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}
                      </td>
                      <td className="px-4 py-2.5 text-xs text-muted-foreground">
                        {s.fermeture_at ? new Date(s.fermeture_at).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "—"}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono">{fmt(s.ca_ttc)}</td>
                      <td className="px-4 py-2.5 text-right font-mono text-success">{fmt(s.marge_brute)}</td>
                      <td className="px-4 py-2.5 text-right">
                        <Badge variant="outline" className={`text-xs font-mono ${s.marge_pct >= 20 ? "border-success/30 text-success" : "border-amber-500/30 text-amber-600"}`}>
                          {s.marge_pct}%
                        </Badge>
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-xs">
                        {s.ecart !== null ? (
                          <span className={s.ecart >= 0 ? "text-success" : "text-destructive"}>
                            {s.ecart >= 0 ? "+" : ""}{fmt(s.ecart)}
                          </span>
                        ) : "—"}
                      </td>
                      <td className="px-4 py-2.5 text-center">
                        <Badge variant="outline" className={s.statut === "ouverte"
                          ? "border-success/30 bg-success/10 text-success text-xs"
                          : "text-xs"}>
                          {s.statut === "ouverte" ? "Ouverte" : "Fermée"}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="flex h-48 items-center justify-center text-muted-foreground">Aucune session sur cette période.</div>
          )}
        </TabsContent>

        {/* ── Onglet Stock ───────────────────────────────────────────────── */}
        <TabsContent value="stock" className="space-y-5 pt-4">
          {lstk ? (
            <div className="flex h-48 items-center justify-center animate-pulse text-muted-foreground">Chargement…</div>
          ) : rapportStock ? (
            <>
              <div className="grid gap-3 grid-cols-2 sm:grid-cols-4">
                <KpiCard title="Valeur stock (achat)" value={fmt((rapportStock as any).valeur_stock)} />
                <KpiCard title="Valeur stock (vente)" value={fmt((rapportStock as any).valeur_vente)} />
                <KpiCard title="Marge potentielle"    value={fmt((rapportStock as any).marge_stock)} color="success" />
                <KpiCard title="Références actives"   value={(rapportStock as any).nb_references} />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                {/* Ruptures */}
                <div className="surface-card p-4">
                  <h3 className="font-display font-semibold mb-3 text-destructive flex items-center gap-2">
                    <Package className="h-4 w-4" /> Ruptures de stock ({(rapportStock as any).ruptures?.length ?? 0})
                  </h3>
                  {(rapportStock as any).ruptures?.length ? (
                    <table className="w-full text-xs">
                      <thead><tr className="text-muted-foreground border-b border-border">
                        <th className="pb-1 text-left">Code</th><th className="pb-1 text-left">Produit</th>
                      </tr></thead>
                      <tbody className="divide-y divide-border">
                        {(rapportStock as any).ruptures.map((r: any) => (
                          <tr key={r.code} className="hover:bg-muted/20">
                            <td className="py-1.5 font-mono">{r.code}</td>
                            <td className="py-1.5">{r.nom}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : <p className="text-sm text-muted-foreground">Aucune rupture.</p>}
                </div>

                {/* Critiques */}
                <div className="surface-card p-4">
                  <h3 className="font-display font-semibold mb-3 text-amber-600 flex items-center gap-2">
                    <Package className="h-4 w-4" /> Stocks critiques ({(rapportStock as any).critiques?.length ?? 0})
                  </h3>
                  {(rapportStock as any).critiques?.length ? (
                    <table className="w-full text-xs">
                      <thead><tr className="text-muted-foreground border-b border-border">
                        <th className="pb-1 text-left">Produit</th>
                        <th className="pb-1 text-right">Stock</th>
                        <th className="pb-1 text-right">Min.</th>
                      </tr></thead>
                      <tbody className="divide-y divide-border">
                        {(rapportStock as any).critiques.map((r: any) => (
                          <tr key={r.code} className="hover:bg-muted/20">
                            <td className="py-1.5">{r.nom}</td>
                            <td className="py-1.5 text-right font-mono text-amber-600">{r.stock_actuel}</td>
                            <td className="py-1.5 text-right font-mono text-muted-foreground">{r.stock_minimum}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : <p className="text-sm text-muted-foreground">Aucun stock critique.</p>}
                </div>
              </div>
            </>
          ) : (
            <div className="flex h-48 items-center justify-center text-muted-foreground">Aucune donnée stock.</div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
