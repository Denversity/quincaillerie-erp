import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { ArrowDownToLine, ArrowUpFromLine, ClipboardCheck, Layers, Plus, Sliders } from "lucide-react";
import { toast } from "sonner";
import { dateCourte } from "@/lib/format";
import { useAuth } from "@/lib/auth-context";
import { PermissionGate } from "@/components/PermissionGate";
import { StatCard } from "@/components/StatCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { downloadCsv, downloadXlsx, toCsv, type ExportFormat } from "@/lib/export";
import { useMouvementsStock, useProduits, useAjusterStock } from "@/hooks/useApi";
import type { TypeMouvementStock } from "@/lib/types";

export const Route = createFileRoute("/_app/stock")({ component: () => <PermissionGate perm="stock.view"><StockContent /></PermissionGate> });

const TYPE_MS_LABEL: Record<TypeMouvementStock, string> = {
  entree:"Entrée", sortie:"Sortie", ajustement:"Ajustement",
  transfert_out:"Transfert sortant", transfert_in:"Transfert entrant", inventaire:"Inventaire",
};
const TYPE_MS_TONE: Record<TypeMouvementStock, string> = {
  entree:"bg-success/15 text-success", sortie:"bg-destructive/15 text-destructive",
  ajustement:"bg-warning/15 text-warning-foreground",
  transfert_out:"bg-primary/10 text-primary", transfert_in:"bg-primary/10 text-primary",
  inventaire:"bg-muted text-foreground",
};

function StockContent() {
  const { agence, user, can } = useAuth();
  const [filterType, setFilterType] = useState("tous");
  const [searchMvt, setSearchMvt] = useState("");
  const [exportFmt, setExportFmt] = useState<ExportFormat>("csv");

  // Ajustement stock
  const [showAjust, setShowAjust] = useState(false);
  const [ajustProduitId, setAjustProduitId] = useState("");
  const [ajustQte, setAjustQte] = useState("");
  const [ajustMotif, setAjustMotif] = useState("");

  const { data: mouvements, isLoading: loadMvt, refetch: refetchMvt } = useMouvementsStock({ agence: agence?.id });
  const { data: produits } = useProduits({ agence: agence?.id });
  const ajusterMut = useAjusterStock();

  const mvtFiltered = useMemo(() =>
    (mouvements ?? [])
      .filter((m) => filterType === "tous" || m.type === filterType)
      .filter((m) => !searchMvt.trim() || (m.produit_nom + m.produit_code + m.motif).toLowerCase().includes(searchMvt.toLowerCase())),
    [mouvements, filterType, searchMvt]);

  const ruptures  = (produits ?? []).filter((p) => p.stock_actuel <= 0).length;
  const alertes   = (produits ?? []).filter((p) => p.stock_actuel > 0 && p.stock_actuel <= p.stock_minimum).length;
  const valeurStk = (produits ?? []).reduce((s, p) => s + p.stock_actuel * p.prix_achat, 0);

  const handleAjuster = async () => {
    if (!ajustProduitId || !ajustQte || !ajustMotif.trim()) { toast.error("Remplissez tous les champs."); return; }
    const produit = (produits ?? []).find((p) => p.id === ajustProduitId);
    if (!produit) return;
    const delta = Number(ajustQte) - produit.stock_actuel;
    try {
      await ajusterMut.mutateAsync({ produit_id: ajustProduitId, quantite: delta, motif: ajustMotif, utilisateurNom: user?.nom ?? "—", agenceId: agence?.id ?? "ag-1" });
      toast.success(`Stock de "${produit.nom}" ajusté à ${ajustQte}.`);
      setShowAjust(false); setAjustProduitId(""); setAjustQte(""); setAjustMotif("");
      refetchMvt();
    } catch (e: any) { toast.error(e.message); }
  };

  const handleExport = () => {
    const rows = mvtFiltered.map((m) => ({ date: m.date, code: m.produit_code, produit: m.produit_nom, type: TYPE_MS_LABEL[m.type], quantite: m.quantite, stock_avant: m.stock_avant, stock_apres: m.stock_apres, motif: m.motif }));
    if (exportFmt === "xlsx") downloadXlsx(`mouvements-stock-${agence?.code}.xlsx`, rows, "Mouvements");
    else downloadCsv(`mouvements-stock-${agence?.code}.csv`, toCsv(rows));
    toast.success(`${rows.length} mouvements exportés.`);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Gestion du stock</h1>
          <p className="text-sm text-muted-foreground">{agence?.nom}</p>
        </div>
        <div className="flex gap-2">
          {can("rapports.export") && (
            <div className="flex gap-1">
              <Select value={exportFmt} onValueChange={(v) => setExportFmt(v as ExportFormat)}>
                <SelectTrigger className="h-9 w-24 text-xs cursor-pointer"><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="csv">CSV</SelectItem><SelectItem value="xlsx">Excel</SelectItem></SelectContent>
              </Select>
              <Button variant="outline" size="sm" className="cursor-pointer" onClick={handleExport}>Exporter</Button>
            </div>
          )}
          {can("stock.adjust") && (
            <Button size="sm" className="cursor-pointer gap-1.5" onClick={() => setShowAjust(true)}>
              <Sliders className="h-4 w-4" /> Ajuster stock
            </Button>
          )}
        </div>
      </div>

      <div className="kpi-grid">
        <StatCard label="Ruptures" value={ruptures} icon={ArrowUpFromLine} tone="warning" />
        <StatCard label="Alertes stock" value={alertes} icon={ArrowDownToLine} tone="info" />
        <StatCard label="Références" value={(produits ?? []).length} icon={Layers} tone="primary" />
        <StatCard label="Valeur stock" value={valeurStk} format="fcfa" icon={ClipboardCheck} tone="success" />
      </div>

      <Tabs defaultValue="mouvements">
        <TabsList>
          <TabsTrigger value="mouvements" className="cursor-pointer">Mouvements</TabsTrigger>
          <TabsTrigger value="produits" className="cursor-pointer">État des stocks</TabsTrigger>
        </TabsList>

        <TabsContent value="mouvements" className="space-y-3 pt-3">
          <div className="surface-card flex flex-wrap gap-3 p-3">
            <Input value={searchMvt} onChange={(e) => setSearchMvt(e.target.value)} placeholder="Produit, motif…" className="flex-1 min-w-[200px]" />
            <Select value={filterType} onValueChange={setFilterType}>
              <SelectTrigger className="w-[180px] cursor-pointer"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="tous">Tous types</SelectItem>
                {(Object.keys(TYPE_MS_LABEL) as TypeMouvementStock[]).map((t) => <SelectItem key={t} value={t}>{TYPE_MS_LABEL[t]}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="surface-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/40 text-left text-xs uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">Date</th><th className="px-4 py-3">Produit</th>
                    <th className="px-4 py-3">Type</th><th className="px-4 py-3 text-right">Qté</th>
                    <th className="px-4 py-3 text-right">Avant</th><th className="px-4 py-3 text-right">Après</th>
                    <th className="px-4 py-3">Motif</th><th className="px-4 py-3">Opérateur</th>
                  </tr>
                </thead>
                <tbody>
                  {loadMvt ? (
                    <tr><td colSpan={8} className="py-8 text-center text-muted-foreground animate-pulse">Chargement…</td></tr>
                  ) : mvtFiltered.map((m) => (
                    <tr key={m.id} className="border-t border-border hover:bg-muted/30">
                      <td className="px-4 py-2.5 text-muted-foreground text-xs">{dateCourte(m.date)}</td>
                      <td className="px-4 py-2.5">
                        <div className="font-medium text-sm">{m.produit_nom}</div>
                        <div className="font-mono text-[11px] text-muted-foreground">{m.produit_code}</div>
                      </td>
                      <td className="px-4 py-2.5"><Badge variant="outline" className={`text-xs ${TYPE_MS_TONE[m.type]}`}>{TYPE_MS_LABEL[m.type]}</Badge></td>
                      <td className={`px-4 py-2.5 text-right font-mono font-semibold ${m.quantite > 0 ? "text-success" : "text-destructive"}`}>{m.quantite > 0 ? "+" : ""}{m.quantite}</td>
                      <td className="px-4 py-2.5 text-right font-mono text-muted-foreground">{m.stock_avant}</td>
                      <td className="px-4 py-2.5 text-right font-mono font-semibold">{m.stock_apres}</td>
                      <td className="px-4 py-2.5 text-muted-foreground text-xs">{m.motif}</td>
                      <td className="px-4 py-2.5 text-muted-foreground text-xs">{m.utilisateur_nom}</td>
                    </tr>
                  ))}
                  {!loadMvt && mvtFiltered.length === 0 && <tr><td colSpan={8} className="py-10 text-center text-muted-foreground">Aucun mouvement.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="produits" className="pt-3">
          <div className="surface-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/40 text-left text-xs uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">Code</th><th className="px-4 py-3">Désignation</th>
                    <th className="px-4 py-3">Catégorie</th><th className="px-4 py-3 text-right">Stock</th>
                    <th className="px-4 py-3 text-right">Minimum</th><th className="px-4 py-3">État</th>
                  </tr>
                </thead>
                <tbody>
                  {(produits ?? []).map((p) => {
                    const rupture = p.stock_actuel <= 0;
                    const alerte  = !rupture && p.stock_actuel <= p.stock_minimum;
                    return (
                      <tr key={p.id} className="border-t border-border hover:bg-muted/30">
                        <td className="px-4 py-2.5 font-mono text-xs text-muted-foreground">{p.code}</td>
                        <td className="px-4 py-2.5 font-medium">{p.nom}</td>
                        <td className="px-4 py-2.5 text-muted-foreground">{p.categorie}</td>
                        <td className={`px-4 py-2.5 text-right font-mono font-semibold ${rupture ? "text-destructive" : alerte ? "text-warning" : ""}`}>{p.stock_actuel} {p.unite}</td>
                        <td className="px-4 py-2.5 text-right font-mono text-muted-foreground">{p.stock_minimum}</td>
                        <td className="px-4 py-2.5">
                          {rupture ? <Badge variant="outline" className="text-xs border-destructive/30 bg-destructive/10 text-destructive">Rupture</Badge>
                            : alerte ? <Badge variant="outline" className="text-xs border-warning/30 bg-warning/10 text-warning-foreground">Alerte</Badge>
                            : <Badge variant="outline" className="text-xs border-success/30 bg-success/10 text-success">OK</Badge>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </TabsContent>
      </Tabs>

      {/* Dialog ajustement */}
      <Dialog open={showAjust} onOpenChange={setShowAjust}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Sliders className="h-5 w-5 text-primary" /> Ajustement de stock</DialogTitle>
            <DialogDescription>Saisir le nouveau stock réel constaté.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>Article *</Label>
              <Select value={ajustProduitId} onValueChange={setAjustProduitId}>
                <SelectTrigger className="cursor-pointer"><SelectValue placeholder="Choisir un article…" /></SelectTrigger>
                <SelectContent>{(produits ?? []).map((p) => <SelectItem key={p.id} value={p.id}>{p.code} — {p.nom} (stock: {p.stock_actuel})</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Nouveau stock réel *</Label>
              <Input type="number" min={0} value={ajustQte} onChange={(e) => setAjustQte(e.target.value)} placeholder="Ex: 25" />
            </div>
            <div className="space-y-1.5">
              <Label>Motif *</Label>
              <Input value={ajustMotif} onChange={(e) => setAjustMotif(e.target.value)} placeholder="Comptage physique, casse…" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" className="cursor-pointer" onClick={() => setShowAjust(false)}>Annuler</Button>
            <Button className="cursor-pointer" onClick={handleAjuster} disabled={ajusterMut.isPending}>
              {ajusterMut.isPending ? "Enregistrement…" : "Valider l'ajustement"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
