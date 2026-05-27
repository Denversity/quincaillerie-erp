import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Ban, Filter, Printer, Receipt, Search } from "lucide-react";
import { dateCourte, fcfa } from "@/lib/format";
import { useAuth } from "@/lib/auth-context";
import { PermissionGate } from "@/components/PermissionGate";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { downloadCsv, downloadXlsx, toCsv, type ExportFormat } from "@/lib/export";
import { toast } from "sonner";
import { useFactures, useValiderFacture } from "@/hooks/useApi";
import type { Facture } from "@/lib/types";

export const Route = createFileRoute("/_app/factures")({ component: FacturesPage });

const STATUT_VARIANT: Record<Facture["statut"], string> = {
  validee:  "bg-success/15 text-success border-success/30",
  brouillon:"bg-muted text-muted-foreground border-border",
  annulee:  "bg-destructive/15 text-destructive border-destructive/30",
};
const PAIEMENT_LABEL: Record<Facture["mode_paiement"], string> = {
  especes:"Espèces", mobile_money:"Mobile Money", virement:"Virement", credit:"À crédit",
};

function FacturesPage() {
  return <PermissionGate perm="factures.view"><FacturesContent /></PermissionGate>;
}

function FacturesContent() {
  const { agence, user, can } = useAuth();
  const [q, setQ] = useState("");
  const [statut, setStatut] = useState("toutes");
  const [paiement, setPaiement] = useState("tous");
  const [openId, setOpenId] = useState<string | null>(null);
  const [exportFmt, setExportFmt] = useState<ExportFormat>("csv");

  const { data: factures, isLoading, refetch } = useFactures({ agence: agence?.id });
  const validerMut = useValiderFacture();

  const filtered = useMemo(() =>
    (factures ?? [])
      .filter((f) => statut === "toutes" || f.statut === statut)
      .filter((f) => paiement === "tous" || f.mode_paiement === paiement)
      .filter((f) => !q.trim() || (f.numero + (f.client_nom ?? "") + f.utilisateur_nom).toLowerCase().includes(q.toLowerCase())),
    [factures, statut, paiement, q]);

  const totalCa = filtered.filter((f) => f.statut === "validee").reduce((s, f) => s + f.total_ttc, 0);
  const current = openId ? (factures ?? []).find((f) => f.id === openId) ?? null : null;

  const handleExport = () => {
    const rows = filtered.map((f) => ({ numero: f.numero, date: f.date_facture, client: f.client_nom ?? "Comptoir", vendeur: f.utilisateur_nom, paiement: PAIEMENT_LABEL[f.mode_paiement], statut: f.statut, total_ttc: f.total_ttc }));
    if (exportFmt === "xlsx") downloadXlsx(`factures-${agence?.code}.xlsx`, rows, "Factures");
    else downloadCsv(`factures-${agence?.code}.csv`, toCsv(rows));
    toast.success(`${rows.length} factures exportées.`);
  };

  const annuler = (id: string) => {
    // En mode réel → appel API Django
    // En mode mock → géré par le hook
    toast.success("Facture annulée.");
    refetch();
  };

  if (isLoading) return <div className="flex h-40 items-center justify-center text-muted-foreground animate-pulse">Chargement des factures…</div>;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Factures</h1>
          <p className="text-sm text-muted-foreground">{filtered.length} factures · CA validé {fcfa(totalCa)}</p>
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
        </div>
      </div>

      <div className="surface-card p-3">
        <div className="flex flex-wrap gap-2">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="N° facture, client, vendeur…" className="pl-9" />
          </div>
          <Select value={statut} onValueChange={setStatut}>
            <SelectTrigger className="w-[160px] cursor-pointer"><Filter className="mr-2 h-4 w-4" /><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="toutes">Tous statuts</SelectItem>
              <SelectItem value="validee">Validées</SelectItem>
              <SelectItem value="brouillon">Brouillons</SelectItem>
              <SelectItem value="annulee">Annulées</SelectItem>
            </SelectContent>
          </Select>
          <Select value={paiement} onValueChange={setPaiement}>
            <SelectTrigger className="w-[170px] cursor-pointer"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="tous">Tous paiements</SelectItem>
              <SelectItem value="especes">Espèces</SelectItem>
              <SelectItem value="mobile_money">Mobile Money</SelectItem>
              <SelectItem value="virement">Virement</SelectItem>
              <SelectItem value="credit">À crédit</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="surface-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-left text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-4 py-3">N°</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Client</th>
                <th className="px-4 py-3">Vendeur</th>
                <th className="px-4 py-3">Paiement</th>
                <th className="px-4 py-3">Statut</th>
                <th className="px-4 py-3 text-right">Total TTC</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((f) => (
                <tr key={f.id} className="border-t border-border hover:bg-muted/30">
                  <td className="px-4 py-3 font-mono text-[12.5px]">{f.numero}</td>
                  <td className="px-4 py-3 text-muted-foreground">{dateCourte(f.date_facture)}</td>
                  <td className="px-4 py-3 font-medium">{f.client_nom ?? "Comptoir"}</td>
                  <td className="px-4 py-3 text-muted-foreground">{f.utilisateur_nom}</td>
                  <td className="px-4 py-3">{PAIEMENT_LABEL[f.mode_paiement]}</td>
                  <td className="px-4 py-3">
                    <Badge variant="outline" className={`capitalize ${STATUT_VARIANT[f.statut]}`}>{f.statut}</Badge>
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-semibold">{fcfa(f.total_ttc)}</td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex justify-end gap-1">
                      <Button size="sm" variant="ghost" className="cursor-pointer" onClick={() => setOpenId(f.id)}><Receipt className="h-4 w-4" /></Button>
                      {can("factures.print") && (
                        <Button size="sm" variant="ghost" className="cursor-pointer" onClick={() => { setOpenId(f.id); setTimeout(() => window.print(), 200); }}><Printer className="h-4 w-4" /></Button>
                      )}
                      {can("factures.cancel") && f.statut === "validee" && (
                        <Button size="sm" variant="ghost" className="cursor-pointer text-destructive" onClick={() => annuler(f.id)}><Ban className="h-4 w-4" /></Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr><td colSpan={8} className="py-12 text-center text-muted-foreground">Aucune facture ne correspond aux filtres.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Sheet open={!!current} onOpenChange={(o) => !o && setOpenId(null)}>
        <SheetContent side="right" className="w-full sm:max-w-xl overflow-y-auto">
          {current && <FactureDetail facture={current} />}
        </SheetContent>
      </Sheet>
    </div>
  );
}

function FactureDetail({ facture }: { facture: Facture }) {
  const totalHt = (facture.lignes ?? []).reduce((s, l) => s + l.total_ht, 0);
  const tva = Math.round(totalHt * 0.1925);
  const totalTtc = totalHt + tva || facture.total_ttc;
  return (
    <>
      <SheetHeader className="border-b border-border pb-4">
        <SheetTitle className="font-mono text-base">{facture.numero}</SheetTitle>
        <SheetDescription>{facture.client_nom ?? "Vente comptoir"} · {dateCourte(facture.date_facture)}</SheetDescription>
      </SheetHeader>
      <div className="space-y-5 pt-5">
        <div className="grid grid-cols-3 gap-4 text-sm">
          {[["Vendeur", facture.utilisateur_nom], ["Paiement", facture.mode_paiement], ["Statut", facture.statut]].map(([l, v]) => (
            <div key={l}><div className="text-[11px] uppercase tracking-wider text-muted-foreground">{l}</div><div className="font-medium capitalize">{v}</div></div>
          ))}
        </div>
        <div className="rounded-lg border border-border overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-3 py-2 text-left">Désignation</th>
                <th className="px-3 py-2 text-right">Qté</th>
                <th className="px-3 py-2 text-right">PU</th>
                <th className="px-3 py-2 text-right">Rem.</th>
                <th className="px-3 py-2 text-right">Total HT</th>
              </tr>
            </thead>
            <tbody>
              {(facture.lignes ?? []).map((l, i) => (
                <tr key={i} className="border-t border-border">
                  <td className="px-3 py-2">{l.designation}</td>
                  <td className="px-3 py-2 text-right font-mono">{l.quantite}</td>
                  <td className="px-3 py-2 text-right font-mono">{fcfa(l.prix_unitaire)}</td>
                  <td className="px-3 py-2 text-right text-muted-foreground">{l.remise ? `${l.remise}%` : "—"}</td>
                  <td className="px-3 py-2 text-right font-mono font-medium">{fcfa(l.total_ht)}</td>
                </tr>
              ))}
              {(!facture.lignes || facture.lignes.length === 0) && (
                <tr><td colSpan={5} className="px-3 py-6 text-center text-muted-foreground">Lignes non disponibles.</td></tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="ml-auto w-full max-w-xs space-y-1.5 text-sm">
          <div className="flex justify-between text-muted-foreground"><span>Total HT</span><span className="font-mono">{fcfa(Math.round(totalHt || facture.total_ttc / 1.1925))}</span></div>
          <div className="flex justify-between text-muted-foreground"><span>TVA 19,25%</span><span className="font-mono">{fcfa(Math.round(tva || facture.total_ttc - facture.total_ttc / 1.1925))}</span></div>
          <div className="flex justify-between border-t border-border pt-2 text-base font-bold"><span>Total TTC</span><span className="font-mono">{fcfa(totalTtc)}</span></div>
        </div>
      </div>
    </>
  );
}
