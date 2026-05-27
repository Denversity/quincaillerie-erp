import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import {
  Users, Plus, Search, Eye, CreditCard, History,
  TrendingUp, ArrowUpRight, Wallet, AlertCircle,
} from "lucide-react";
import { toast } from "sonner";
import { fcfa, dateCourte } from "@/lib/format";
import { useAuth } from "@/lib/auth-context";
import { PermissionGate } from "@/components/PermissionGate";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
  DialogFooter, DialogDescription,
} from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  useClients, useCreateClient, useUpdateClient,
  useHistoriqueClient, usePayerClient,
} from "@/hooks/useApi";
import type { Client } from "@/lib/types";

export const Route = createFileRoute("/_app/clients")({
  component: () => <PermissionGate perm="clients.view"><ClientsContent /></PermissionGate>,
});

const NIVEAUX: Record<string, string> = {
  Bronze: "border-amber-700/30 bg-amber-700/10 text-amber-700",
  Argent: "border-slate-400/30 bg-slate-400/10 text-slate-500",
  Or:     "border-yellow-500/30 bg-yellow-500/10 text-yellow-600",
  Platine:"border-sky-500/30 bg-sky-500/10 text-sky-600",
};
const MODE_LABEL: Record<string, string> = {
  especes: "Espèces", mobile_money: "Mobile Money",
  virement: "Virement", cheque: "Chèque",
};

function ClientsContent() {
  const { can } = useAuth();
  const { data: clients = [], isLoading, refetch } = useClients();
  const createClient = useCreateClient();
  const updateClient = useUpdateClient();
  const payerClient  = usePayerClient();

  const [search, setSearch]       = useState("");
  const [catFilter, setCatFilter] = useState("tous");

  // Dialogs
  const [showForm,   setShowForm]   = useState<"none" | "create" | "edit">("none");
  const [showDetail, setShowDetail] = useState<Client | null>(null);
  const [showPayer,  setShowPayer]  = useState<Client | null>(null);
  const [editingId,  setEditingId]  = useState<string | null>(null);

  // Formulaire client
  const [form, setForm] = useState({
    nom: "", telephone: "", email: "", adresse: "",
    categorie: "particulier", plafond_credit: "0",
  });

  // Formulaire paiement
  const [paiForm, setPaiForm] = useState({
    montant: "", mode: "especes", notes: "", facture_numero: "",
  });

  // Historique client sélectionné
  const { data: historique, isLoading: histLoading } = useHistoriqueClient(showDetail?.id ?? null);

  const filtered = clients.filter((c) => {
    const q = search.toLowerCase();
    const ok = !q || c.nom.toLowerCase().includes(q) || c.code.toLowerCase().includes(q) || (c.telephone ?? "").includes(q);
    return ok && (catFilter === "tous" || c.categorie === catFilter);
  });

  const openCreate = () => {
    setForm({ nom: "", telephone: "", email: "", adresse: "", categorie: "particulier", plafond_credit: "0" });
    setEditingId(null);
    setShowForm("create");
  };

  const openEdit = (c: Client) => {
    setForm({
      nom: c.nom, telephone: c.telephone ?? "", email: c.email ?? "",
      adresse: c.adresse ?? "", categorie: c.categorie,
      plafond_credit: String(c.plafond_credit ?? 0),
    });
    setEditingId(c.id);
    setShowForm("edit");
  };

  const saveClient = async () => {
    if (!form.nom.trim()) { toast.error("Nom obligatoire."); return; }
    try {
      if (showForm === "create") {
        await createClient.mutateAsync({ ...form, plafond_credit: Number(form.plafond_credit) } as any);
        toast.success(`Client "${form.nom}" créé.`);
      } else if (editingId) {
        await updateClient.mutateAsync({ id: editingId, ...form, plafond_credit: Number(form.plafond_credit) } as any);
        toast.success("Client mis à jour.");
      }
      setShowForm("none");
    } catch (e: any) { toast.error(e.message ?? "Erreur."); }
  };

  const handlePayer = async () => {
    if (!showPayer) return;
    const montant = Number(paiForm.montant);
    if (!montant || montant <= 0) { toast.error("Montant invalide."); return; }
    try {
      await payerClient.mutateAsync({
        clientId: showPayer.id,
        montant,
        mode: paiForm.mode,
        notes: paiForm.notes,
        facture_numero: paiForm.facture_numero,
      });
      toast.success(`Paiement de ${fcfa(montant)} enregistré.`);
      setShowPayer(null);
      setPaiForm({ montant: "", mode: "especes", notes: "", facture_numero: "" });
    } catch (e: any) { toast.error(e.message ?? "Erreur."); }
  };

  return (
    <div className="space-y-5">
      {/* En-tête */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight flex items-center gap-2">
            <Users className="h-6 w-6 text-primary" /> Clients
          </h1>
          <p className="text-sm text-muted-foreground">{clients.length} client(s) actif(s)</p>
        </div>
        {can("clients.manage") && (
          <Button size="sm" className="cursor-pointer gap-1.5" onClick={openCreate}>
            <Plus className="h-4 w-4" /> Nouveau client
          </Button>
        )}
      </div>

      {/* Filtres */}
      <div className="flex flex-wrap gap-2">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input className="pl-8 h-9" placeholder="Rechercher…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Select value={catFilter} onValueChange={setCatFilter}>
          <SelectTrigger className="cursor-pointer h-9 w-40"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="tous">Toutes catégories</SelectItem>
            <SelectItem value="particulier">Particulier</SelectItem>
            <SelectItem value="professionnel">Professionnel</SelectItem>
            <SelectItem value="revendeur">Revendeur</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Tableau */}
      {isLoading ? (
        <div className="flex h-48 items-center justify-center text-muted-foreground animate-pulse">Chargement…</div>
      ) : (
        <div className="surface-card overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/30 text-left text-[11.5px] font-semibold uppercase tracking-wider text-muted-foreground">
                <th className="px-4 py-2.5">Code</th>
                <th className="px-4 py-2.5">Nom</th>
                <th className="px-4 py-2.5">Téléphone</th>
                <th className="px-4 py-2.5">Catégorie</th>
                <th className="px-4 py-2.5">Fidélité</th>
                <th className="px-4 py-2.5 text-right">Solde dû</th>
                <th className="px-4 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filtered.map((c) => (
                <tr key={c.id} className="hover:bg-muted/30">
                  <td className="px-4 py-2.5 font-mono text-xs font-semibold">{c.code}</td>
                  <td className="px-4 py-2.5 font-medium">{c.nom}</td>
                  <td className="px-4 py-2.5 text-muted-foreground text-xs">{c.telephone || "—"}</td>
                  <td className="px-4 py-2.5 capitalize text-xs">{c.categorie}</td>
                  <td className="px-4 py-2.5">
                    <Badge variant="outline" className={`text-xs ${NIVEAUX[c.niveau_fidelite] ?? ""}`}>
                      {c.niveau_fidelite}
                    </Badge>
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono">
                    {Number(c.solde_du) > 0 ? (
                      <span className="text-destructive font-semibold">{fcfa(c.solde_du)}</span>
                    ) : (
                      <span className="text-success text-xs">À jour</span>
                    )}
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="flex items-center justify-end gap-1">
                      <Button variant="ghost" size="icon" className="cursor-pointer h-7 w-7" title="Historique" onClick={() => setShowDetail(c)}>
                        <History className="h-3.5 w-3.5" />
                      </Button>
                      {can("clients.manage") && (
                        <>
                          <Button variant="ghost" size="icon" className="cursor-pointer h-7 w-7" title="Modifier" onClick={() => openEdit(c)}>
                            <Eye className="h-3.5 w-3.5" />
                          </Button>
                          {Number(c.solde_du) > 0 && (
                            <Button
                              variant="ghost" size="icon"
                              className="cursor-pointer h-7 w-7 text-success hover:text-success"
                              title="Enregistrer paiement"
                              onClick={() => { setShowPayer(c); setPaiForm({ montant: "", mode: "especes", notes: "", facture_numero: "" }); }}
                            >
                              <CreditCard className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr><td colSpan={7} className="py-8 text-center text-muted-foreground">Aucun client trouvé.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Dialog créer / modifier client */}
      <Dialog open={showForm !== "none"} onOpenChange={(o) => !o && setShowForm("none")}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{showForm === "create" ? "Nouveau client" : "Modifier le client"}</DialogTitle>
            <DialogDescription>Renseignez les informations du client.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>Nom *</Label>
              <Input value={form.nom} onChange={(e) => setForm((f) => ({ ...f, nom: e.target.value }))} placeholder="Nom complet ou raison sociale" autoFocus />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Téléphone</Label>
                <Input value={form.telephone} onChange={(e) => setForm((f) => ({ ...f, telephone: e.target.value }))} placeholder="+237 6XX XXX XXX" />
              </div>
              <div className="space-y-1.5">
                <Label>Catégorie</Label>
                <Select value={form.categorie} onValueChange={(v) => setForm((f) => ({ ...f, categorie: v }))}>
                  <SelectTrigger className="cursor-pointer"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="particulier">Particulier</SelectItem>
                    <SelectItem value="professionnel">Professionnel</SelectItem>
                    <SelectItem value="revendeur">Revendeur</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Email</Label>
              <Input type="email" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} placeholder="email@exemple.cm" />
            </div>
            <div className="space-y-1.5">
              <Label>Adresse</Label>
              <Input value={form.adresse} onChange={(e) => setForm((f) => ({ ...f, adresse: e.target.value }))} placeholder="Quartier, ville" />
            </div>
            <div className="space-y-1.5">
              <Label>Plafond de crédit (FCFA)</Label>
              <Input type="number" min={0} value={form.plafond_credit} onChange={(e) => setForm((f) => ({ ...f, plafond_credit: e.target.value }))} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" className="cursor-pointer" onClick={() => setShowForm("none")}>Annuler</Button>
            <Button className="cursor-pointer" onClick={saveClient} disabled={createClient.isPending || updateClient.isPending}>
              {showForm === "create" ? "Créer" : "Enregistrer"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog enregistrer paiement client */}
      <Dialog open={!!showPayer} onOpenChange={(o) => !o && setShowPayer(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CreditCard className="h-5 w-5 text-success" /> Paiement client
            </DialogTitle>
            <DialogDescription>
              {showPayer?.nom} — Solde dû : <strong className="text-destructive">{fcfa(showPayer?.solde_du ?? 0)}</strong>
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>Montant *</Label>
              <Input
                type="number" min={1}
                value={paiForm.montant}
                onChange={(e) => setPaiForm((f) => ({ ...f, montant: e.target.value }))}
                placeholder={String(showPayer?.solde_du ?? 0)}
                autoFocus
              />
            </div>
            <div className="space-y-1.5">
              <Label>Mode de paiement</Label>
              <Select value={paiForm.mode} onValueChange={(v) => setPaiForm((f) => ({ ...f, mode: v }))}>
                <SelectTrigger className="cursor-pointer"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(MODE_LABEL).map(([k, l]) => <SelectItem key={k} value={k}>{l}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>N° facture (optionnel)</Label>
              <Input value={paiForm.facture_numero} onChange={(e) => setPaiForm((f) => ({ ...f, facture_numero: e.target.value }))} placeholder="FAC-0001" />
            </div>
            <div className="space-y-1.5">
              <Label>Notes</Label>
              <Input value={paiForm.notes} onChange={(e) => setPaiForm((f) => ({ ...f, notes: e.target.value }))} placeholder="Remarques optionnelles" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" className="cursor-pointer" onClick={() => setShowPayer(null)}>Annuler</Button>
            <Button className="cursor-pointer bg-success hover:bg-success/90" onClick={handlePayer} disabled={payerClient.isPending}>
              {payerClient.isPending ? "Enregistrement…" : "Valider le paiement"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog historique client */}
      <Dialog open={!!showDetail} onOpenChange={(o) => !o && setShowDetail(null)}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <History className="h-5 w-5 text-primary" /> Historique — {showDetail?.nom}
            </DialogTitle>
          </DialogHeader>

          {histLoading ? (
            <div className="flex h-48 items-center justify-center animate-pulse text-muted-foreground">Chargement…</div>
          ) : historique ? (
            <div className="space-y-5">
              {/* KPIs */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="surface-card p-3 text-center">
                  <div className="text-xs text-muted-foreground mb-1">CA Total</div>
                  <div className="font-bold font-mono">{fcfa(historique.total_facture)}</div>
                </div>
                <div className="surface-card p-3 text-center">
                  <div className="text-xs text-muted-foreground mb-1">Encaissé</div>
                  <div className="font-bold font-mono text-success">{fcfa(historique.total_encaisse)}</div>
                </div>
                <div className="surface-card p-3 text-center">
                  <div className="text-xs text-muted-foreground mb-1">Solde dû</div>
                  <div className={`font-bold font-mono ${historique.solde > 0 ? "text-destructive" : "text-success"}`}>
                    {fcfa(historique.solde)}
                  </div>
                </div>
                <div className="surface-card p-3 text-center">
                  <div className="text-xs text-muted-foreground mb-1">Marge brute</div>
                  <div className="font-bold font-mono text-primary">{fcfa(historique.marge_brute_totale)}</div>
                </div>
              </div>

              <Tabs defaultValue="factures">
                <TabsList>
                  <TabsTrigger value="factures" className="cursor-pointer gap-1.5">
                    Factures ({historique.nb_factures})
                  </TabsTrigger>
                  <TabsTrigger value="paiements" className="cursor-pointer gap-1.5">
                    Paiements ({(historique.reglements?.length ?? 0) + (historique.paiements_directs?.length ?? 0)})
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="factures" className="pt-3">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border text-left text-xs uppercase tracking-wider text-muted-foreground">
                        <th className="pb-2">Date</th>
                        <th className="pb-2">N° Facture</th>
                        <th className="pb-2 text-right">Total TTC</th>
                        <th className="pb-2 text-right">Marge brute</th>
                        <th className="pb-2 text-right">Marge %</th>
                        <th className="pb-2">Mode</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {historique.factures?.map((f: any) => (
                        <tr key={f.id} className="hover:bg-muted/20">
                          <td className="py-2 text-muted-foreground text-xs">{dateCourte(f.date)}</td>
                          <td className="py-2 font-mono font-semibold text-xs">{f.numero}</td>
                          <td className="py-2 text-right font-mono">{fcfa(f.total_ttc)}</td>
                          <td className="py-2 text-right font-mono text-primary">{fcfa(f.marge_brute)}</td>
                          <td className="py-2 text-right">
                            <Badge variant="outline" className="text-xs font-mono">{f.marge_pct}%</Badge>
                          </td>
                          <td className="py-2 text-xs text-muted-foreground capitalize">{f.mode_paiement}</td>
                        </tr>
                      ))}
                      {!historique.factures?.length && (
                        <tr><td colSpan={6} className="py-6 text-center text-muted-foreground">Aucune facture.</td></tr>
                      )}
                    </tbody>
                  </table>
                </TabsContent>

                <TabsContent value="paiements" className="pt-3">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border text-left text-xs uppercase tracking-wider text-muted-foreground">
                        <th className="pb-2">Date</th>
                        <th className="pb-2">Référence</th>
                        <th className="pb-2">Mode</th>
                        <th className="pb-2 text-right">Montant</th>
                        <th className="pb-2">Type</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {[...(historique.reglements ?? []), ...(historique.paiements_directs ?? [])]
                        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
                        .map((p: any) => (
                          <tr key={p.id} className="hover:bg-muted/20">
                            <td className="py-2 text-muted-foreground text-xs">{dateCourte(p.date)}</td>
                            <td className="py-2 font-mono text-xs">{p.numero}</td>
                            <td className="py-2 text-xs">{MODE_LABEL[p.mode] ?? p.mode}</td>
                            <td className="py-2 text-right font-mono font-semibold text-success">{fcfa(p.montant)}</td>
                            <td className="py-2">
                              <Badge variant="outline" className="text-xs">
                                {p.source === "reglement" ? "Règlement" : "Paiement direct"}
                              </Badge>
                            </td>
                          </tr>
                        ))}
                      {!historique.reglements?.length && !historique.paiements_directs?.length && (
                        <tr><td colSpan={5} className="py-6 text-center text-muted-foreground">Aucun paiement.</td></tr>
                      )}
                    </tbody>
                  </table>
                </TabsContent>
              </Tabs>
            </div>
          ) : (
            <div className="flex h-48 items-center justify-center text-muted-foreground">
              <AlertCircle className="mr-2 h-4 w-4" /> Impossible de charger l'historique.
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
