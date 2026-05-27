import { createFileRoute } from "@tanstack/react-router";
import { useState, useMemo, useRef } from "react";
import { ScanBarcode, Plus, Minus, Trash2, CreditCard, Banknote, Smartphone, Search, ShoppingCart, Check, ReceiptText, X } from "lucide-react";
import { toast } from "sonner";
import { useProduits, useClients, useCreateFacture } from "@/hooks/useApi";
import { fcfa } from "@/lib/format";
import { useAuth } from "@/lib/auth-context";
import { useTvaGlobal } from "@/lib/tva-context";
import { PermissionGate } from "@/components/PermissionGate";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import type { Facture, Produit } from "@/lib/types";

export const Route = createFileRoute("/_app/caisse")({ component: CaissePage });

interface LignePanier { produit: Produit; quantite: number; remise: number; }

function CaissePage() {
  return <PermissionGate perm="ventes.create"><CaisseContent /></PermissionGate>;
}

function CaisseContent() {
  const { user, can } = useAuth();
  const { tva: tvaTaux, tvaFactor } = useTvaGlobal(); // TVA dynamique depuis le contexte global
  const { data: produits = [] } = useProduits();
  const { data: clients = [] } = useClients();
  const createFacture = useCreateFacture();

  const [panier, setPanier] = useState<LignePanier[]>([]);
  const [search, setSearch] = useState("");
  const [clientId, setClientId] = useState("comptoir");
  const [mode, setMode] = useState<Facture["mode_paiement"]>("especes");
  const [showPay, setShowPay] = useState(false);
  const [montantPercu, setMontantPercu] = useState("");
  const [receipt, setReceipt] = useState<{ numero: string; total: number; rendu: number } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const produitsDispos = useMemo(() =>
    produits.filter((p) => p.actif && p.stock_actuel > 0)
      .filter((p) => !search.trim() || (p.nom + p.code).toLowerCase().includes(search.toLowerCase())),
    [produits, search]);

  const totalHT  = panier.reduce((s, l) => s + l.produit.prix_vente * l.quantite * (1 - l.remise / 100), 0);
  const totalTVA = totalHT * tvaFactor; // ← TVA dynamique depuis ConfigParam en BD
  const totalTTC = Math.round(totalHT + totalTVA);
  const percu    = parseFloat(montantPercu) || 0;
  const rendu    = mode === "especes" ? Math.max(0, percu - totalTTC) : 0;
  const insuffisant = mode === "especes" && montantPercu !== "" && percu < totalTTC;

  const ajouter = (p: Produit) => {
    setPanier((prev) => {
      const i = prev.findIndex((l) => l.produit.id === p.id);
      if (i >= 0) { const u = [...prev]; u[i] = { ...u[i], quantite: u[i].quantite + 1 }; return u; }
      return [...prev, { produit: p, quantite: 1, remise: 0 }];
    });
    setSearch(""); inputRef.current?.focus();
  };

  const setQte = (id: string, q: number) => {
    if (q <= 0) setPanier((p) => p.filter((l) => l.produit.id !== id));
    else setPanier((p) => p.map((l) => l.produit.id === id ? { ...l, quantite: q } : l));
  };

  const valider = async () => {
    if (panier.length === 0) { toast.error("Panier vide."); return; }
    if (mode === "credit" && clientId === "comptoir") { toast.error("Sélectionnez un client pour la vente à crédit."); return; }
    if (insuffisant) { toast.error("Montant insuffisant."); return; }
    const client = clients.find((c) => c.id === clientId);
    try {
      const result = await createFacture.mutateAsync({
        type: "vente",
        statut: "validee",
        client: clientId !== "comptoir" ? clientId : null,   // ← UUID client envoyé au backend
        client_nom: client?.nom ?? "Comptoir",
        mode_paiement: mode,
        notes: "",
        lignes: panier.map((l) => ({
          produit_id:   l.produit.id,
          designation:  l.produit.nom,
          quantite:     l.quantite,
          prix_unitaire: l.produit.prix_vente,
          remise:        l.remise,
        })),
      } as any);
      const num = (result as any)?.numero ?? "—";
      setReceipt({ numero: num, total: totalTTC, rendu });
      setPanier([]); setShowPay(false); setClientId("comptoir"); setMontantPercu("");
      toast.success(`Vente ${num} enregistrée — ${fcfa(totalTTC)}`);
    } catch (e: any) {
      toast.error("Erreur : " + (e.message ?? "impossible de créer la facture"));
    }
  };

  return (
    <div className="flex h-[calc(100vh-4rem)] gap-4 overflow-hidden">
      {/* Produits */}
      <div className="flex w-72 flex-col gap-3 overflow-hidden">
        <div>
          <h2 className="font-display text-lg font-bold flex items-center gap-2"><ScanBarcode className="h-5 w-5 text-primary" />Caisse</h2>
        </div>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input ref={inputRef} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Nom ou code…" className="pl-9 text-sm" autoFocus />
        </div>
        <div className="flex-1 overflow-y-auto space-y-1">
          {produitsDispos.slice(0, 50).map((p) => (
            <button key={p.id} onClick={() => ajouter(p)} className="w-full cursor-pointer text-left rounded-md border border-border bg-surface hover:bg-muted/50 px-3 py-2 transition-colors">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-mono text-[10px] text-muted-foreground">{p.code}</div>
                  <div className="truncate text-sm font-medium">{p.nom}</div>
                </div>
                <div className="shrink-0 text-right">
                  <div className="text-sm font-semibold text-primary">{fcfa(p.prix_vente)}</div>
                  <div className="text-[10px] text-muted-foreground">stk: {p.stock_actuel}</div>
                </div>
              </div>
            </button>
          ))}
          {produitsDispos.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">Aucun produit.</p>}
        </div>
      </div>

      {/* Panier */}
      <div className="flex flex-1 flex-col gap-3 overflow-hidden">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold flex items-center gap-2"><ShoppingCart className="h-5 w-5 text-primary" />Panier {panier.length > 0 && <Badge variant="outline">{panier.length}</Badge>}</h3>
          {panier.length > 0 && <Button variant="ghost" size="sm" className="cursor-pointer text-destructive" onClick={() => setPanier([])}><Trash2 className="mr-1 h-4 w-4" />Vider</Button>}
        </div>
        <div className="flex-1 overflow-y-auto space-y-1">
          {panier.length === 0 && <div className="surface-card flex h-40 items-center justify-center text-muted-foreground text-sm">Cliquez sur un produit pour l'ajouter</div>}
          {panier.map((l) => {
            const total = Math.round(l.produit.prix_vente * l.quantite * (1 - l.remise / 100));
            return (
              <div key={l.produit.id} className="surface-card flex items-center gap-3 px-3 py-2">
                <div className="flex-1 min-w-0">
                  <div className="truncate text-sm font-medium">{l.produit.nom}</div>
                  <div className="text-xs text-muted-foreground">{fcfa(l.produit.prix_vente)} / {l.produit.unite}</div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <Button variant="outline" size="icon" className="cursor-pointer h-7 w-7" onClick={() => setQte(l.produit.id, l.quantite - 1)}><Minus className="h-3 w-3" /></Button>
                  <Input type="number" min={1} value={l.quantite} onChange={(e) => setQte(l.produit.id, Number(e.target.value))} className="h-7 w-14 text-center text-sm" />
                  <Button variant="outline" size="icon" className="cursor-pointer h-7 w-7" onClick={() => setQte(l.produit.id, l.quantite + 1)}><Plus className="h-3 w-3" /></Button>
                </div>
                {can("ventes.discount") && (
                  <div className="flex items-center gap-1 shrink-0">
                    <Input type="number" min={0} max={50} value={l.remise} onChange={(e) => setPanier((p) => p.map((x) => x.produit.id === l.produit.id ? { ...x, remise: Math.min(50, Number(e.target.value)) } : x))} className="h-7 w-14 text-center text-sm" />
                    <span className="text-xs text-muted-foreground">%</span>
                  </div>
                )}
                <div className="w-24 shrink-0 text-right font-semibold text-sm">{fcfa(total)}</div>
                <Button variant="ghost" size="icon" className="cursor-pointer h-7 w-7 text-destructive" onClick={() => setQte(l.produit.id, 0)}><X className="h-3.5 w-3.5" /></Button>
              </div>
            );
          })}
        </div>
        <div className="surface-card p-4 space-y-3 shrink-0">
          <div className="space-y-1 text-sm">
            <div className="flex justify-between text-muted-foreground"><span>HT</span><span>{fcfa(Math.round(totalHT))}</span></div>
            <div className="flex justify-between text-muted-foreground"><span>TVA {tvaTaux}%</span><span>{fcfa(Math.round(totalTVA))}</span></div>
            <div className="flex justify-between border-t border-border pt-2 text-base font-bold"><span>Total TTC</span><span className="text-primary">{fcfa(totalTTC)}</span></div>
          </div>
          <Button className="cursor-pointer h-11 w-full gap-2 text-base" disabled={panier.length === 0} onClick={() => { setMontantPercu(String(totalTTC)); setShowPay(true); }}>
            <CreditCard className="h-5 w-5" />Encaisser
          </Button>
        </div>
      </div>

      {/* Dialog paiement */}
      <Dialog open={showPay} onOpenChange={setShowPay}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Encaissement</DialogTitle><DialogDescription>Total : <strong>{fcfa(totalTTC)}</strong></DialogDescription></DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>Client</Label>
              <Select value={clientId} onValueChange={setClientId}>
                <SelectTrigger className="cursor-pointer"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="comptoir">Comptoir (anonyme)</SelectItem>
                  {clients.map((c) => <SelectItem key={c.id} value={c.id}>{c.nom}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Mode de paiement</Label>
              <div className="grid grid-cols-2 gap-2">
                {([["especes","Espèces",Banknote],["mobile_money","Mobile Money",Smartphone],["virement","Virement",CreditCard],["credit","À crédit",ReceiptText]] as const).map(([val, label, Icon]) => (
                  <button key={val} onClick={() => setMode(val)} className={`cursor-pointer flex items-center gap-2 rounded-md border px-3 py-2 text-sm font-medium transition-colors ${mode === val ? "border-primary bg-primary/10 text-primary" : "border-border hover:bg-muted/50"}`}>
                    <Icon className="h-4 w-4" />{label}
                  </button>
                ))}
              </div>
            </div>
            {mode === "especes" && (
              <div className="space-y-2 rounded-lg border border-border bg-muted/30 p-3">
                <div className="space-y-1.5">
                  <Label>Montant perçu (FCFA)</Label>
                  <Input type="number" min={0} value={montantPercu} onChange={(e) => setMontantPercu(e.target.value)} className={`text-lg font-bold ${insuffisant ? "border-destructive" : ""}`} autoFocus />
                  {insuffisant && <p className="text-xs text-destructive">Manque {fcfa(totalTTC - percu)}</p>}
                </div>
                {!insuffisant && percu > 0 && (
                  <div className={`flex justify-between rounded-md px-3 py-2 text-sm font-semibold ${rendu > 0 ? "bg-success/10 text-success" : "bg-muted text-muted-foreground"}`}>
                    <span>Rendu monnaie</span><span>{fcfa(rendu)}</span>
                  </div>
                )}
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" className="cursor-pointer" onClick={() => setShowPay(false)}>Annuler</Button>
            <Button className="cursor-pointer gap-2" disabled={insuffisant || createFacture.isPending} onClick={valider}>
              {createFacture.isPending ? "Enregistrement…" : <><Check className="h-4 w-4" />Valider</>}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Ticket */}
      <Dialog open={!!receipt} onOpenChange={() => setReceipt(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle className="flex items-center gap-2"><ReceiptText className="h-5 w-5 text-success" />Vente enregistrée</DialogTitle></DialogHeader>
          {receipt && (
            <div className="space-y-3 py-2 font-mono text-sm">
              <div className="flex justify-between"><span className="text-muted-foreground">N°</span><span className="font-bold">{receipt.numero}</span></div>
              <div className="flex justify-between border-t border-border pt-2 font-bold text-base"><span>Total TTC</span><span className="text-primary">{fcfa(receipt.total)}</span></div>
              {receipt.rendu > 0 && <div className="flex justify-between text-success font-semibold"><span>Rendu monnaie</span><span>{fcfa(receipt.rendu)}</span></div>}
            </div>
          )}
          <DialogFooter><Button className="cursor-pointer w-full" onClick={() => setReceipt(null)}><Check className="mr-2 h-4 w-4" />Fermer</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
