import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { CheckCircle2, PackageCheck, Plus, Search, Truck, X } from "lucide-react";
import { useAchats, useReceptions, useFournisseurs, useProduits, useCreateAchat, useReceptionnerAchat } from "@/hooks/useApi";
import { dateCourte, fcfa } from "@/lib/format";
import { useAuth } from "@/lib/auth-context";
import { useTvaGlobal } from "@/lib/tva-context";
import { PermissionGate } from "@/components/PermissionGate";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription, SheetFooter } from "@/components/ui/sheet";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { downloadCsv, downloadXlsx, toCsv, type ExportFormat } from "@/lib/export";
import { toast } from "sonner";
import type { CommandeAchat } from "@/lib/types";

export const Route = createFileRoute("/_app/achats")({ component: AchatsPage });

const STATUT_VARIANT: Record<CommandeAchat["statut"], string> = {
  brouillon:"bg-muted text-muted-foreground border-border",
  envoyee:"bg-info/15 text-info border-info/30",
  partielle:"bg-warning/20 text-warning-foreground border-warning/40",
  receptionnee:"bg-success/15 text-success border-success/30",
  annulee:"bg-destructive/15 text-destructive border-destructive/30",
};

function AchatsPage() {
  return <PermissionGate perm="achats.view"><AchatsContent /></PermissionGate>;
}

function AchatsContent() {
  const { agence, user, can } = useAuth();
  const { data: achats = [], isLoading, refetch: refetchAchats } = useAchats();
  const { data: receptions = [], refetch: refetchReceptions } = useReceptions();
  const { data: fournisseurs = [] } = useFournisseurs();
  const { data: produits = [] } = useProduits();
  const createAchat = useCreateAchat();
  const receptionnerMut = useReceptionnerAchat();

  const [q, setQ] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [exportFmt, setExportFmt] = useState<ExportFormat>("csv");

  const filtered = useMemo(() =>
    achats.filter((a) => !q.trim() ||
      a.numero.toLowerCase().includes(q.toLowerCase()) ||
      a.fournisseur_nom.toLowerCase().includes(q.toLowerCase())),
    [achats, q]);

  const current = openId ? achats.find((a) => a.id === openId) ?? null : null;

  const handleReceptionner = async (achatId: string, quantites: Record<string, number>) => {
    try {
      await receptionnerMut.mutateAsync({ id: achatId, quantites, utilisateurNom: user?.nom ?? "—" });
      setOpenId(null);
      refetchAchats();
      refetchReceptions();
      toast.success("Réception enregistrée. Stock mis à jour.");
    } catch (e: any) { toast.error(e.message ?? "Erreur lors de la réception."); }
  };

  const handleCreate = async (data: {
    fournisseur_id: string; fournisseur_nom: string;
    date_livraison_prevue: string; notes: string;
    lignes: Array<{ produit_id: string; designation: string; quantite: number; prix_unitaire: number }>;
  }) => {
    if (data.lignes.length === 0) { toast.error("Ajoutez au moins un article."); return; }
    try {
      await createAchat.mutateAsync({
        fournisseur: data.fournisseur_id,
        fournisseur_nom: data.fournisseur_nom,
        date_livraison_prevue: data.date_livraison_prevue || undefined,
        statut: "brouillon",
        utilisateur_nom: user?.nom ?? "—",
        agence_id: agence?.id ?? "",
        notes: data.notes,
        lignes: data.lignes.map((l) => ({
          produit: l.produit_id,
          designation: l.designation,
          quantite: l.quantite,
          prix_unitaire: l.prix_unitaire,
        })),
      } as any);
      setShowCreate(false);
      refetchAchats();
      toast.success("Commande créée avec succès.");
    } catch (e: any) { toast.error(e.message ?? "Erreur lors de la création."); }
  };

  const handleExport = () => {
    const rows = filtered.map((a) => ({ numero: a.numero, fournisseur: a.fournisseur_nom, date: a.date_commande, statut: a.statut, total_ttc: a.total_ttc }));
    if (exportFmt === "xlsx") downloadXlsx(`achats-${agence?.code}.xlsx`, rows, "Commandes");
    else downloadCsv(`achats-${agence?.code}.csv`, toCsv(rows));
    toast.success(`${rows.length} commandes exportées.`);
  };

  if (isLoading) return <div className="flex h-40 items-center justify-center text-muted-foreground animate-pulse">Chargement…</div>;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Achats &amp; Réceptions</h1>
          <p className="text-sm text-muted-foreground">{filtered.length} commandes · {receptions.length} réceptions</p>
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
          {can("achats.create") && (
            <Button className="cursor-pointer" onClick={() => setShowCreate(true)}>
              <Plus className="mr-2 h-4 w-4" /> Nouvelle commande
            </Button>
          )}
        </div>
      </div>

      <Tabs defaultValue="commandes">
        <TabsList>
          <TabsTrigger value="commandes" className="cursor-pointer"><Truck className="mr-2 h-4 w-4" />Commandes</TabsTrigger>
          <TabsTrigger value="receptions" className="cursor-pointer"><PackageCheck className="mr-2 h-4 w-4" />Réceptions</TabsTrigger>
        </TabsList>

        <TabsContent value="commandes" className="space-y-4">
          <div className="surface-card p-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="N° commande ou fournisseur…" className="pl-9" />
            </div>
          </div>
          <div className="surface-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/40 text-left text-xs uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">N°</th><th className="px-4 py-3">Fournisseur</th>
                    <th className="px-4 py-3">Commandée le</th><th className="px-4 py-3">Livraison prévue</th>
                    <th className="px-4 py-3">Statut</th><th className="px-4 py-3 text-right">Total TTC</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((a) => (
                    <tr key={a.id} className="border-t border-border hover:bg-muted/30">
                      <td className="px-4 py-3 font-mono text-[12.5px]">{a.numero}</td>
                      <td className="px-4 py-3 font-medium">{a.fournisseur_nom}</td>
                      <td className="px-4 py-3 text-muted-foreground">{dateCourte(a.date_commande)}</td>
                      <td className="px-4 py-3 text-muted-foreground">{a.date_livraison_prevue ? dateCourte(a.date_livraison_prevue) : "—"}</td>
                      <td className="px-4 py-3"><Badge variant="outline" className={`capitalize ${STATUT_VARIANT[a.statut]}`}>{a.statut}</Badge></td>
                      <td className="px-4 py-3 text-right font-mono font-semibold">{fcfa(a.total_ttc)}</td>
                      <td className="px-4 py-3 text-right"><Button size="sm" variant="ghost" className="cursor-pointer" onClick={() => setOpenId(a.id)}>Détails</Button></td>
                    </tr>
                  ))}
                  {filtered.length === 0 && <tr><td colSpan={7} className="py-12 text-center text-muted-foreground">Aucune commande.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="receptions">
          <div className="surface-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/40 text-left text-xs uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">N° réception</th><th className="px-4 py-3">Commande</th>
                    <th className="px-4 py-3">Date</th><th className="px-4 py-3">Magasinier</th>
                    <th className="px-4 py-3 text-right">Lignes</th>
                  </tr>
                </thead>
                <tbody>
                  {receptions.map((r) => (
                    <tr key={r.id} className="border-t border-border hover:bg-muted/30">
                      <td className="px-4 py-3 font-mono text-[12.5px]">{r.numero}</td>
                      <td className="px-4 py-3 font-mono text-[12.5px] text-muted-foreground">{r.commande_numero}</td>
                      <td className="px-4 py-3 text-muted-foreground">{dateCourte(r.date_reception)}</td>
                      <td className="px-4 py-3">{r.utilisateur_nom}</td>
                      <td className="px-4 py-3 text-right">{r.lignes?.length ?? 0}</td>
                    </tr>
                  ))}
                  {receptions.length === 0 && <tr><td colSpan={5} className="py-8 text-center text-muted-foreground">Aucune réception.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        </TabsContent>
      </Tabs>

      <Sheet open={!!current} onOpenChange={(o) => !o && setOpenId(null)}>
        <SheetContent side="right" className="w-full sm:max-w-2xl overflow-y-auto">
          {current && <CommandeDetail commande={current} canReceive={can("achats.receive")} onReceive={(qts) => handleReceptionner(current.id, qts)} isPending={receptionnerMut.isPending} />}
        </SheetContent>
      </Sheet>

      <NouvelleCommandeDialog open={showCreate} onClose={() => setShowCreate(false)} onCreate={handleCreate} fournisseurs={fournisseurs} produits={produits} isPending={createAchat.isPending} />
    </div>
  );
}

function CommandeDetail({ commande, canReceive, onReceive, isPending }: { commande: CommandeAchat; canReceive: boolean; onReceive: (q: Record<string, number>) => void; isPending: boolean; }) {
  const [qts, setQts] = useState<Record<string, number>>(() =>
    Object.fromEntries((commande.lignes ?? []).map((l) => [l.produit_id, Math.max(0, l.quantite - l.quantite_recue)])));

  return (
    <>
      <SheetHeader className="border-b border-border pb-4">
        <SheetTitle className="font-mono text-base">{commande.numero}</SheetTitle>
        <SheetDescription>{commande.fournisseur_nom} · {dateCourte(commande.date_commande)}</SheetDescription>
      </SheetHeader>
      <div className="space-y-4 pt-5">
        <div className="rounded-lg border border-border overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-3 py-2 text-left">Article</th><th className="px-3 py-2 text-right">Cmd.</th>
                <th className="px-3 py-2 text-right">Reçu</th><th className="px-3 py-2 text-right">PU</th>
                {canReceive && commande.statut !== "receptionnee" && <th className="px-3 py-2 text-right">À recevoir</th>}
              </tr>
            </thead>
            <tbody>
              {(commande.lignes ?? []).map((l) => {
                const reste = l.quantite - l.quantite_recue;
                return (
                  <tr key={l.produit_id} className="border-t border-border">
                    <td className="px-3 py-2">{l.designation}</td>
                    <td className="px-3 py-2 text-right font-mono">{l.quantite}</td>
                    <td className="px-3 py-2 text-right font-mono"><span className={l.quantite_recue === l.quantite ? "text-success" : ""}>{l.quantite_recue}</span></td>
                    <td className="px-3 py-2 text-right font-mono">{fcfa(l.prix_unitaire)}</td>
                    {canReceive && commande.statut !== "receptionnee" && (
                      <td className="px-3 py-2 text-right">
                        <Input type="number" min={0} max={reste} value={qts[l.produit_id] ?? 0}
                          onChange={(e) => setQts((p) => ({ ...p, [l.produit_id]: Math.max(0, Math.min(reste, Number(e.target.value))) }))}
                          className="ml-auto h-8 w-20 text-right" disabled={reste === 0} />
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="ml-auto w-full max-w-xs space-y-1 text-sm">
          <div className="flex justify-between text-muted-foreground"><span>Total HT</span><span>{fcfa(commande.total_ht)}</span></div>
          <div className="flex justify-between border-t border-border pt-2 font-bold text-base"><span>Total TTC</span><span>{fcfa(commande.total_ttc)}</span></div>
        </div>
      </div>
      {canReceive && commande.statut !== "receptionnee" && commande.statut !== "annulee" && (
        <SheetFooter className="mt-6 border-t border-border pt-4">
          <Button className="cursor-pointer w-full" onClick={() => onReceive(qts)} disabled={isPending}>
            <CheckCircle2 className="mr-2 h-4 w-4" />{isPending ? "Enregistrement…" : "Enregistrer la réception"}
          </Button>
        </SheetFooter>
      )}
    </>
  );
}

function NouvelleCommandeDialog({ open, onClose, onCreate, fournisseurs, produits, isPending }: { open: boolean; onClose: () => void; onCreate: (d: any) => void; fournisseurs: any[]; produits: any[]; isPending: boolean; }) {
  const { tva: tvaTaux, tvaFactor } = useTvaGlobal();
  const [fournisseurId, setFournisseurId] = useState("");
  const [dateLivraison, setDateLivraison] = useState("");
  const [notes, setNotes] = useState("");
  const [lignes, setLignes] = useState<Array<{ produit_id: string; designation: string; quantite: number; prix_unitaire: number }>>([]);
  const [searchP, setSearchP] = useState("");

  const produitsFiltres = produits.filter((p) => !searchP.trim() || (p.nom + p.code).toLowerCase().includes(searchP.toLowerCase()));
  const totalHT = lignes.reduce((s, l) => s + l.quantite * l.prix_unitaire, 0);

  const submit = () => {
    if (!fournisseurId) { toast.error("Sélectionnez un fournisseur."); return; }
    const frn = fournisseurs.find((f) => f.id === fournisseurId);
    onCreate({ fournisseur_id: fournisseurId, fournisseur_nom: frn?.nom ?? "", date_livraison_prevue: dateLivraison, notes, lignes });
    setFournisseurId(""); setDateLivraison(""); setNotes(""); setLignes([]);
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><Truck className="h-5 w-5 text-primary" />Nouvelle commande fournisseur</DialogTitle>
          <DialogDescription>Renseignez les articles à commander.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Fournisseur *</Label>
              <Select value={fournisseurId} onValueChange={setFournisseurId}>
                <SelectTrigger className="cursor-pointer"><SelectValue placeholder="Choisir…" /></SelectTrigger>
                <SelectContent>{fournisseurs.map((f) => <SelectItem key={f.id} value={f.id}>{f.nom}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Livraison prévue</Label>
              <Input type="date" value={dateLivraison} onChange={(e) => setDateLivraison(e.target.value)} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Ajouter un article</Label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={searchP} onChange={(e) => setSearchP(e.target.value)} placeholder="Nom ou code produit…" className="pl-9" />
            </div>
            {searchP && (
              <div className="max-h-40 overflow-y-auto rounded-md border border-border bg-surface shadow-sm">
                {produitsFiltres.slice(0, 8).map((p) => (
                  <button key={p.id} onClick={() => { if (!lignes.find((l) => l.produit_id === p.id)) setLignes((prev) => [...prev, { produit_id: p.id, designation: p.nom, quantite: 1, prix_unitaire: p.prix_achat }]); setSearchP(""); }}
                    className="cursor-pointer w-full text-left px-3 py-2 text-sm hover:bg-muted/50 flex justify-between">
                    <span>{p.code} — {p.nom}</span>
                    <span className="text-muted-foreground">{fcfa(p.prix_achat)}</span>
                  </button>
                ))}
                {produitsFiltres.length === 0 && <p className="px-3 py-2 text-sm text-muted-foreground">Aucun résultat.</p>}
              </div>
            )}
          </div>
          {lignes.length > 0 && (
            <div className="rounded-md border border-border overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-muted/30 text-xs uppercase text-muted-foreground">
                  <tr><th className="px-3 py-2 text-left">Article</th><th className="px-3 py-2 text-right">Qté</th><th className="px-3 py-2 text-right">PU (FCFA)</th><th className="px-3 py-2 text-right">Total</th><th className="px-3 py-2"></th></tr>
                </thead>
                <tbody>
                  {lignes.map((l, i) => (
                    <tr key={l.produit_id} className="border-t border-border">
                      <td className="px-3 py-2">{l.designation}</td>
                      <td className="px-3 py-2"><Input type="number" min={1} value={l.quantite} onChange={(e) => setLignes((p) => p.map((x, j) => j === i ? { ...x, quantite: Number(e.target.value) } : x))} className="ml-auto h-7 w-20 text-right text-xs" /></td>
                      <td className="px-3 py-2"><Input type="number" min={0} value={l.prix_unitaire} onChange={(e) => setLignes((p) => p.map((x, j) => j === i ? { ...x, prix_unitaire: Number(e.target.value) } : x))} className="ml-auto h-7 w-28 text-right text-xs" /></td>
                      <td className="px-3 py-2 text-right font-mono text-xs">{fcfa(Math.round(l.quantite * l.prix_unitaire))}</td>
                      <td className="px-3 py-2"><button onClick={() => setLignes((p) => p.filter((_, j) => j !== i))} className="cursor-pointer text-destructive"><X className="h-4 w-4" /></button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="flex justify-end gap-6 border-t border-border bg-muted/20 px-3 py-2 text-sm font-semibold">
                <span>Total HT : {fcfa(Math.round(totalHT))}</span>
                <span>Total TTC : {fcfa(Math.round(totalHT * (1 + tvaFactor)))} <span className="text-xs font-normal text-muted-foreground">(TVA {tvaTaux}%)</span></span>
              </div>
            </div>
          )}
          <div className="space-y-1.5"><Label>Notes</Label><Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Remarques…" /></div>
        </div>
        <DialogFooter>
          <Button variant="outline" className="cursor-pointer" onClick={onClose}>Annuler</Button>
          <Button className="cursor-pointer" onClick={submit} disabled={lignes.length === 0 || isPending}>
            <Plus className="mr-2 h-4 w-4" />{isPending ? "Création…" : `Créer la commande`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
