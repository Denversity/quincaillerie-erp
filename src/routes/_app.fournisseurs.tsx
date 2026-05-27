import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Mail, Phone, Plus, Search, Truck, Edit2, History, CreditCard, ArrowDownToLine } from "lucide-react";
import { toast } from "sonner";
import { fcfa, dateCourte } from "@/lib/format";
import { useAuth } from "@/lib/auth-context";
import { PermissionGate } from "@/components/PermissionGate";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { downloadCsv, downloadXlsx, toCsv, type ExportFormat } from "@/lib/export";
import { useFournisseurs, useCreateFournisseur, useUpdateFournisseur } from "@/hooks/useApi";
import { api, USE_MOCKS } from "@/lib/api";
import type { Fournisseur } from "@/lib/types";

export const Route = createFileRoute("/_app/fournisseurs")({
  component: () => <PermissionGate perm="fournisseurs.view"><FournisseursContent /></PermissionGate>,
});

const EMPTY = { nom: "", contact: "", telephone: "", email: "", ville: "", delai_livraison_j: 7 };

const SOLDE_COLOR = (solde: number) => {
  if (solde > 0) return "border-destructive/30 bg-destructive/10 text-destructive";
  if (solde < 0) return "border-success/30 bg-success/10 text-success";
  return "border-muted text-muted-foreground";
};

function FournisseursContent() {
  const { agence, can } = useAuth();
  const [q, setQ] = useState("");
  const [exportFmt, setExportFmt] = useState<ExportFormat>("csv");
  const [dialog, setDialog] = useState<"none" | "create" | "edit">("none");
  const [editing, setEditing] = useState<Fournisseur | null>(null);
  const [form, setForm] = useState({ ...EMPTY });
  const [fournisseurDetail, setFournisseurDetail] = useState<string | null>(null); // id for detail sheet
  const [showPayer, setShowPayer] = useState<Fournisseur | null>(null);

  const { data: fournisseurs = [], isLoading, refetch } = useFournisseurs();
  const createMut = useCreateFournisseur();
  const updateMut = useUpdateFournisseur();

  const list = useMemo(() =>
    fournisseurs.filter((f) =>
      !q.trim() || (f.nom + (f.code ?? "") + (f.ville ?? "")).toLowerCase().includes(q.toLowerCase())),
    [fournisseurs, q]);

  const openCreate = () => { setForm({ ...EMPTY }); setEditing(null); setDialog("create"); };
  const openEdit   = (f: Fournisseur) => {
    setForm({ nom: f.nom, contact: f.contact ?? "", telephone: f.telephone ?? "", email: f.email ?? "", ville: f.ville ?? "", delai_livraison_j: f.delai_livraison_j });
    setEditing(f); setDialog("edit");
  };

  const save = async () => {
    if (!form.nom.trim()) { toast.error("Le nom est obligatoire."); return; }
    try {
      if (dialog === "create") {
        await createMut.mutateAsync(form as any);
        toast.success(`Fournisseur "${form.nom}" créé.`);
      } else if (editing) {
        await updateMut.mutateAsync({ id: editing.id, ...form } as any);
        toast.success("Fournisseur mis à jour.");
      }
      setDialog("none"); refetch();
    } catch (e: any) { toast.error(e.message ?? "Erreur."); }
  };

  const handleExport = () => {
    if (exportFmt === "xlsx") downloadXlsx(`fournisseurs-${agence?.code}.xlsx`, list, "Fournisseurs");
    else downloadCsv(`fournisseurs-${agence?.code}.csv`, toCsv(list));
    toast.success(`${list.length} fournisseurs exportés.`);
  };

  if (isLoading) return <div className="flex h-40 items-center justify-center text-muted-foreground animate-pulse">Chargement…</div>;

  return (
    <div className="space-y-5">
      {/* En-tête */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight flex items-center gap-2">
            <Truck className="h-6 w-6 text-primary" /> Fournisseurs
          </h1>
          <p className="text-sm text-muted-foreground">{list.length} fournisseur(s)</p>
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
          {can("fournisseurs.edit") && (
            <Button size="sm" className="cursor-pointer gap-1.5" onClick={openCreate}>
              <Plus className="h-4 w-4" /> Nouveau fournisseur
            </Button>
          )}
        </div>
      </div>

      <div className="surface-card p-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nom, code, ville…" className="pl-9" />
        </div>
      </div>

      {/* Grille cartes */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {list.map((f) => {
          const solde = Number((f as any).solde ?? 0);
          return (
            <div key={f.id} className="surface-card p-5 space-y-4">
              {/* Header carte */}
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">{f.code}</div>
                  <h3 className="font-display text-base font-semibold leading-tight truncate">{f.nom}</h3>
                  {f.contact && <p className="text-sm text-muted-foreground">{f.contact}</p>}
                </div>
                <div className="flex gap-1 shrink-0">
                  {can("fournisseurs.edit") && (
                    <Button variant="ghost" size="icon" className="cursor-pointer h-8 w-8" onClick={() => openEdit(f)}>
                      <Edit2 className="h-3.5 w-3.5" />
                    </Button>
                  )}
                  <Button variant="ghost" size="icon" className="cursor-pointer h-8 w-8" onClick={() => setFournisseurDetail(f.id)} title="Historique">
                    <History className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>

              {/* Coordonnées */}
              <div className="space-y-1 text-sm">
                {f.telephone && <div className="flex items-center gap-2 text-muted-foreground"><Phone className="h-3.5 w-3.5" />{f.telephone}</div>}
                {f.email    && <div className="flex items-center gap-2 text-muted-foreground"><Mail  className="h-3.5 w-3.5" />{f.email}</div>}
              </div>

              {/* Footer carte */}
              <div className="flex items-center justify-between border-t border-border pt-3 gap-2">
                <div>
                  <div className="text-[11px] uppercase tracking-wider text-muted-foreground">Délai</div>
                  <div className="text-sm font-semibold">{f.delai_livraison_j} j</div>
                </div>
                <div className="text-right">
                  <div className="text-[11px] uppercase tracking-wider text-muted-foreground">Solde dû</div>
                  <Badge variant="outline" className={`font-mono ${SOLDE_COLOR(solde)}`}>
                    {solde > 0 ? `Je dois ${fcfa(solde)}` : solde < 0 ? `Il me doit ${fcfa(Math.abs(solde))}` : "Soldé"}
                  </Badge>
                </div>
                {can("tresorerie.manage") && solde > 0 && (
                  <Button size="sm" variant="outline" className="cursor-pointer gap-1 h-8 text-xs" onClick={() => setShowPayer(f)}>
                    <CreditCard className="h-3.5 w-3.5" /> Payer
                  </Button>
                )}
              </div>
            </div>
          );
        })}
        {list.length === 0 && (
          <div className="col-span-full surface-card p-12 text-center text-muted-foreground">Aucun fournisseur.</div>
        )}
      </div>

      {/* Sheet historique fournisseur */}
      {fournisseurDetail && (
        <FournisseurDetailSheet
          fournisseurId={fournisseurDetail}
          onClose={() => setFournisseurDetail(null)}
        />
      )}

      {/* Dialog paiement fournisseur */}
      {showPayer && (
        <PayerFournisseurDialog
          fournisseur={showPayer}
          onClose={() => setShowPayer(null)}
          onPaid={() => { refetch(); setShowPayer(null); }}
        />
      )}

      {/* Dialog création / édition */}
      <Dialog open={dialog !== "none"} onOpenChange={(o) => !o && setDialog("none")}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{dialog === "create" ? "Nouveau fournisseur" : "Modifier"}</DialogTitle>
            <DialogDescription>Informations du fournisseur.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1.5"><Label>Nom *</Label><Input value={form.nom} onChange={(e) => setForm((f) => ({ ...f, nom: e.target.value }))} autoFocus /></div>
            <div className="space-y-1.5"><Label>Contact</Label><Input value={form.contact} onChange={(e) => setForm((f) => ({ ...f, contact: e.target.value }))} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label>Téléphone</Label><Input value={form.telephone} onChange={(e) => setForm((f) => ({ ...f, telephone: e.target.value }))} /></div>
              <div className="space-y-1.5"><Label>Ville</Label><Input value={form.ville} onChange={(e) => setForm((f) => ({ ...f, ville: e.target.value }))} /></div>
            </div>
            <div className="space-y-1.5"><Label>Email</Label><Input type="email" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} /></div>
            <div className="space-y-1.5"><Label>Délai livraison (jours)</Label><Input type="number" min={1} value={form.delai_livraison_j} onChange={(e) => setForm((f) => ({ ...f, delai_livraison_j: Number(e.target.value) }))} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" className="cursor-pointer" onClick={() => setDialog("none")}>Annuler</Button>
            <Button className="cursor-pointer" onClick={save} disabled={createMut.isPending || updateMut.isPending}>
              {createMut.isPending || updateMut.isPending ? "Enregistrement…" : dialog === "create" ? "Créer" : "Enregistrer"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ── Sheet historique complet fournisseur ──────────────────────────────────────
function FournisseurDetailSheet({ fournisseurId, onClose }: { fournisseurId: string; onClose: () => void }) {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useState(() => {
    (async () => {
      try {
        if (!USE_MOCKS) {
          const d = await api.get(`/fournisseurs/${fournisseurId}/historique/`);
          setData(d);
        }
      } catch (e: any) { toast.error("Impossible de charger l'historique."); }
      finally { setLoading(false); }
    })();
  });

  return (
    <Sheet open onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="right" className="w-full sm:max-w-2xl overflow-y-auto">
        <SheetHeader className="border-b border-border pb-4">
          <SheetTitle className="flex items-center gap-2">
            <History className="h-5 w-5 text-primary" />
            {data?.fournisseur?.nom ?? "Chargement…"}
          </SheetTitle>
          <SheetDescription>Historique des achats et paiements</SheetDescription>
        </SheetHeader>

        {loading && <div className="flex h-40 items-center justify-center text-muted-foreground animate-pulse">Chargement…</div>}

        {data && (
          <div className="space-y-6 pt-5">
            {/* Solde global */}
            <div className={`rounded-lg border p-4 flex items-center justify-between ${Number(data.solde) > 0 ? "border-destructive/30 bg-destructive/5" : "border-success/30 bg-success/5"}`}>
              <div>
                <div className="text-xs uppercase tracking-wider text-muted-foreground">Solde</div>
                <div className={`text-2xl font-bold font-mono ${Number(data.solde) > 0 ? "text-destructive" : "text-success"}`}>
                  {Number(data.solde) > 0 ? `Je dois ${fcfa(Number(data.solde))}` : Number(data.solde) < 0 ? `Il me doit ${fcfa(Math.abs(Number(data.solde)))}` : "Soldé"}
                </div>
              </div>
              <div className="text-right text-sm text-muted-foreground space-y-1">
                <div>Réceptions : <span className="font-mono font-semibold">{fcfa(Number(data.total_receptions))}</span></div>
                <div>Paiements :  <span className="font-mono font-semibold">{fcfa(Number(data.total_paiements))}</span></div>
              </div>
            </div>

            <Tabs defaultValue="commandes">
              <TabsList>
                <TabsTrigger value="commandes" className="cursor-pointer">Commandes ({data.commandes?.length ?? 0})</TabsTrigger>
                <TabsTrigger value="paiements" className="cursor-pointer">Paiements ({data.paiements?.length ?? 0})</TabsTrigger>
              </TabsList>

              <TabsContent value="commandes" className="pt-3">
                <div className="rounded-lg border border-border overflow-hidden">
                  <table className="w-full text-sm">
                    <thead className="bg-muted/40 text-xs uppercase tracking-wider text-muted-foreground">
                      <tr>
                        <th className="px-3 py-2 text-left">N°</th>
                        <th className="px-3 py-2 text-left">Date</th>
                        <th className="px-3 py-2 text-left">Statut</th>
                        <th className="px-3 py-2 text-right">Total TTC</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(data.commandes ?? []).map((c: any) => (
                        <tr key={c.id} className="border-t border-border hover:bg-muted/20">
                          <td className="px-3 py-2 font-mono text-xs">{c.numero}</td>
                          <td className="px-3 py-2 text-muted-foreground text-xs">{dateCourte(c.date_commande)}</td>
                          <td className="px-3 py-2"><Badge variant="outline" className="text-xs capitalize">{c.statut}</Badge></td>
                          <td className="px-3 py-2 text-right font-mono font-semibold">{fcfa(Number(c.total_ttc))}</td>
                        </tr>
                      ))}
                      {(data.commandes ?? []).length === 0 && (
                        <tr><td colSpan={4} className="px-3 py-6 text-center text-muted-foreground">Aucune commande.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </TabsContent>

              <TabsContent value="paiements" className="pt-3">
                <div className="rounded-lg border border-border overflow-hidden">
                  <table className="w-full text-sm">
                    <thead className="bg-muted/40 text-xs uppercase tracking-wider text-muted-foreground">
                      <tr>
                        <th className="px-3 py-2 text-left">N°</th>
                        <th className="px-3 py-2 text-left">Date</th>
                        <th className="px-3 py-2 text-left">Mode</th>
                        <th className="px-3 py-2 text-left">Référence</th>
                        <th className="px-3 py-2 text-right">Montant</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(data.paiements ?? []).map((p: any) => (
                        <tr key={p.id} className="border-t border-border hover:bg-muted/20">
                          <td className="px-3 py-2 font-mono text-xs">{p.numero}</td>
                          <td className="px-3 py-2 text-muted-foreground text-xs">{dateCourte(p.date)}</td>
                          <td className="px-3 py-2 text-muted-foreground capitalize">{p.mode?.replace("_", " ")}</td>
                          <td className="px-3 py-2 text-muted-foreground text-xs">{p.reference || "—"}</td>
                          <td className="px-3 py-2 text-right font-mono font-semibold text-success">{fcfa(Number(p.montant))}</td>
                        </tr>
                      ))}
                      {(data.paiements ?? []).length === 0 && (
                        <tr><td colSpan={5} className="px-3 py-6 text-center text-muted-foreground">Aucun paiement enregistré.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </TabsContent>
            </Tabs>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

// ── Dialog payer fournisseur ──────────────────────────────────────────────────
function PayerFournisseurDialog({ fournisseur, onClose, onPaid }: { fournisseur: Fournisseur; onClose: () => void; onPaid: () => void; }) {
  const [form, setForm] = useState({ montant: "", mode: "virement", reference: "", notes: "" });
  const [loading, setLoading] = useState(false);

  const pay = async () => {
    if (!form.montant) { toast.error("Montant obligatoire."); return; }
    setLoading(true);
    try {
      await api.post(`/fournisseurs/${fournisseur.id}/payer/`, {
        montant: Number(form.montant),
        mode: form.mode,
        reference: form.reference,
        notes: form.notes,
      });
      toast.success(`Paiement de ${fcfa(Number(form.montant))} enregistré.`);
      onPaid();
    } catch (e: any) { toast.error(e.message ?? "Erreur."); }
    finally { setLoading(false); }
  };

  const solde = Number((fournisseur as any).solde ?? 0);

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CreditCard className="h-5 w-5 text-primary" /> Paiement fournisseur
          </DialogTitle>
          <DialogDescription>
            {fournisseur.nom} · Solde dû : <strong>{fcfa(solde)}</strong>
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3 py-2">
          <div className="space-y-1.5">
            <Label>Montant (FCFA) *</Label>
            <Input type="number" min={0} max={solde} value={form.montant} onChange={(e) => setForm((f) => ({ ...f, montant: e.target.value }))} placeholder={String(solde)} autoFocus />
          </div>
          <div className="space-y-1.5">
            <Label>Mode de paiement</Label>
            <Select value={form.mode} onValueChange={(v) => setForm((f) => ({ ...f, mode: v }))}>
              <SelectTrigger className="cursor-pointer"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="virement">Virement</SelectItem>
                <SelectItem value="cheque">Chèque</SelectItem>
                <SelectItem value="especes">Espèces</SelectItem>
                <SelectItem value="mobile_money">Mobile Money</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5"><Label>Référence</Label><Input value={form.reference} onChange={(e) => setForm((f) => ({ ...f, reference: e.target.value }))} placeholder="N° chèque, virement…" /></div>
          <div className="space-y-1.5"><Label>Notes</Label><Input value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} /></div>
        </div>
        <DialogFooter>
          <Button variant="outline" className="cursor-pointer" onClick={onClose}>Annuler</Button>
          <Button className="cursor-pointer" onClick={pay} disabled={loading}>
            {loading ? "Enregistrement…" : "Valider le paiement"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
