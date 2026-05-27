import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  Banknote, CircleDollarSign, HandCoins, Lock, Plus,
  Smartphone, Unlock, Wallet, AlertTriangle, ReceiptText,
  CreditCard, Building2, ArrowUpRight, Loader2,
} from "lucide-react";
import { toast } from "sonner";
import { dateCourte, fcfa } from "@/lib/format";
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
import { useSessions, useMouvementsCaisse, useReglements, useClients, useFournisseurs } from "@/hooks/useApi";
import { api, USE_MOCKS } from "@/lib/api";
import type { Client, Fournisseur } from "@/lib/types";

export const Route = createFileRoute("/_app/tresorerie")({
  component: () => <PermissionGate perm="tresorerie.view"><TresorerieContent /></PermissionGate>,
});

const MODE_LABEL: Record<string, string> = {
  especes: "Espèces", mobile_money: "Mobile Money",
  virement: "Virement", cheque: "Chèque", credit: "À crédit",
};
const TYPE_LABEL: Record<string, string> = {
  vente: "Vente", reglement_client: "Règlement client",
  achat: "Achat fournisseur", depense: "Dépense",
  apport: "Apport caisse", retrait: "Retrait caisse", transfert: "Transfert",
  paiement_fournisseur: "Paiement fournisseur",
};

// ─────────────────────────────────────────────────────────────────────────────
function TresorerieContent() {
  const { agence, can } = useAuth();

  const peutGererSession   = can("tresorerie.session");
  const peutFaireReglement = can("tresorerie.reglement");
  const peutSaisirDepense  = can("tresorerie.depense");

  const { data: sessions    = [], refetch: refSess } = useSessions();
  const { data: mouvements  = [], refetch: refMvt  } = useMouvementsCaisse();
  const { data: reglements  = [], refetch: refReg  } = useReglements();
  const { data: clients     = [], isLoading: loadingClients     } = useClients();
  const { data: fournisseurs = [], isLoading: loadingFournisseurs } = useFournisseurs();

  const [showOuvrir,   setShowOuvrir]   = useState(false);
  const [showFermer,   setShowFermer]   = useState(false);
  const [showNewMvt,   setShowNewMvt]   = useState(false);
  const [showReglement, setShowReglement] = useState(false);
  const [showPaiFrn,   setShowPaiFrn]   = useState(false);
  const [fondInitial,  setFondInitial]  = useState("");
  const [bilan,        setBilan]        = useState<any>(null);
  const [loading,      setLoading]      = useState(false);

  const sessionActive = useMemo(
    () => sessions.find((s) => s.statut === "ouverte") ?? null,
    [sessions]
  );

  // Bilan temps réel
  useEffect(() => {
    if (!sessionActive || USE_MOCKS) return;
    const load = async () => {
      try { setBilan(await api.get(`/tresorerie/sessions/${sessionActive.id}/bilan/`)); } catch {}
    };
    load();
    const t = setInterval(load, 15_000);
    return () => clearInterval(t);
  }, [sessionActive?.id]);

  const ouvrirSession = async () => {
    const fond = Number(fondInitial);
    if (isNaN(fond) || fond < 0) { toast.error("Fond invalide."); return; }
    setLoading(true);
    try {
      if (!USE_MOCKS) await api.post("/tresorerie/sessions/", { fond_initial: fond });
      await refSess();
      setShowOuvrir(false); setFondInitial("");
      toast.success("Session de caisse ouverte.");
    } catch (e: any) { toast.error(e.message ?? "Erreur."); }
    finally { setLoading(false); }
  };

  const afterPaiement = () => { refReg(); refMvt(); refSess(); };

  const totalEsp = Number(sessionActive?.total_especes  ?? 0);
  const totalMob = Number(sessionActive?.total_mobile   ?? 0);
  const totalVir = Number(sessionActive?.total_virement ?? 0);
  const totalChq = Number(sessionActive?.total_cheque   ?? 0);
  const totalGen = totalEsp + totalMob + totalVir + totalChq;

  // Tris
  const clientsTries = useMemo(
    () => [...clients].sort((a, b) => Number(b.solde_du) - Number(a.solde_du)),
    [clients]
  );
  const fournisseursTries = useMemo(
    () => [...fournisseurs].sort((a, b) => Number(b.encours) - Number(a.encours)),
    [fournisseurs]
  );
  const clientsEnDette     = clientsTries.filter((c) => Number(c.solde_du) > 0);
  const fournisseursEnDette = fournisseursTries.filter((f) => Number(f.encours) > 0);

  return (
    <div className="space-y-5">

      {/* ── En-tête ─────────────────────────────────────────────────────── */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Trésorerie</h1>
          <p className="text-sm text-muted-foreground">{agence?.nom}</p>
        </div>

        {/* Boutons — logique claire, SANS doublon */}
        <div className="flex flex-wrap gap-2">

          {/* Session : ouvrir OU fermer+mouvement */}
          {peutGererSession && !sessionActive && (
            <Button size="sm" className="cursor-pointer gap-1.5 bg-success hover:bg-success/90 text-white"
              onClick={() => setShowOuvrir(true)} disabled={loading}>
              <Unlock className="h-4 w-4" /> {loading ? "Ouverture…" : "Ouvrir la caisse"}
            </Button>
          )}
          {peutGererSession && sessionActive && (
            <>
              {peutSaisirDepense && (
                <Button size="sm" variant="outline" className="cursor-pointer gap-1.5" onClick={() => setShowNewMvt(true)}>
                  <Plus className="h-4 w-4" /> Mouvement
                </Button>
              )}
              <Button size="sm" variant="outline"
                className="cursor-pointer gap-1.5 border-destructive/40 text-destructive hover:bg-destructive/10"
                onClick={() => setShowFermer(true)}>
                <Lock className="h-4 w-4" /> Fermer la caisse
              </Button>
            </>
          )}

          {/* Règlements — toujours accessibles, une seule fois */}
          {peutFaireReglement && (
            <>
              <Button size="sm" className="cursor-pointer gap-1.5" onClick={() => setShowReglement(true)}>
                <HandCoins className="h-4 w-4" /> Règlement client
              </Button>
              <Button size="sm" variant="outline" className="cursor-pointer gap-1.5" onClick={() => setShowPaiFrn(true)}>
                <Building2 className="h-4 w-4" /> Payer fournisseur
              </Button>
            </>
          )}
        </div>
      </div>

      {/* ── Bandeau session ──────────────────────────────────────────────── */}
      {sessionActive ? (
        <div className="surface-card flex flex-wrap items-center justify-between gap-4 border-l-4 border-success p-4">
          <div className="flex items-center gap-3">
            <Unlock className="h-5 w-5 text-success" />
            <div>
              <div className="font-semibold text-success">Session ouverte — {sessionActive.numero}</div>
              <div className="text-sm text-muted-foreground">
                Ouverture : {dateCourte(sessionActive.ouverture_at)} · Fond initial : {fcfa(sessionActive.fond_initial)}
              </div>
            </div>
          </div>
          {bilan && (
            <div className="text-sm text-right">
              <div className="text-muted-foreground">Espèces théoriques</div>
              <div className="font-mono font-bold text-lg">{fcfa(Math.round(bilan.theorique_especes))}</div>
            </div>
          )}
        </div>
      ) : (
        <div className="surface-card flex items-center justify-between gap-4 border-l-4 border-warning p-4">
          <div className="flex items-center gap-3">
            <AlertTriangle className="h-5 w-5 text-warning-foreground" />
            <div className="text-sm">
              <div className="font-medium">Aucune session ouverte</div>
              <div className="text-muted-foreground">Ouvrez une session pour activer le suivi de caisse.</div>
            </div>
          </div>
          {peutGererSession && (
            <Button size="sm" className="cursor-pointer gap-1.5 bg-success hover:bg-success/90 text-white shrink-0"
              onClick={() => setShowOuvrir(true)}>
              <Unlock className="h-4 w-4" /> Ouvrir maintenant
            </Button>
          )}
        </div>
      )}

      {/* ── KPIs ─────────────────────────────────────────────────────────── */}
      <div className="kpi-grid">
        <StatCard label="Espèces"        value={totalEsp} format="fcfa" icon={Banknote}         tone="success" />
        <StatCard label="Mobile Money"   value={totalMob} format="fcfa" icon={Smartphone}       tone="info"    />
        <StatCard label="Virements"      value={totalVir} format="fcfa" icon={CircleDollarSign} tone="primary" />
        <StatCard label="Total encaissé" value={totalGen} format="fcfa" icon={Wallet}           tone="warning" />
      </div>

      {/* ── Onglets ──────────────────────────────────────────────────────── */}
      <Tabs defaultValue="mouvements">
        <TabsList>
          <TabsTrigger value="mouvements" className="cursor-pointer"><Wallet      className="mr-2 h-4 w-4" />Mouvements</TabsTrigger>
          <TabsTrigger value="reglements" className="cursor-pointer"><HandCoins   className="mr-2 h-4 w-4" />Règlements</TabsTrigger>
          <TabsTrigger value="dettes"     className="cursor-pointer"><CreditCard  className="mr-2 h-4 w-4" />
            Dettes
            {(clientsEnDette.length + fournisseursEnDette.length) > 0 && (
              <Badge variant="destructive" className="ml-1.5 h-4 px-1.5 text-[10px]">
                {clientsEnDette.length + fournisseursEnDette.length}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="sessions"   className="cursor-pointer"><ReceiptText className="mr-2 h-4 w-4" />Sessions</TabsTrigger>
        </TabsList>

        {/* Mouvements */}
        <TabsContent value="mouvements" className="pt-3">
          <div className="surface-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/40 text-left text-xs uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3">Mode</th>
                    <th className="px-4 py-3">Libellé</th>
                    <th className="px-4 py-3 text-right">Montant</th>
                  </tr>
                </thead>
                <tbody>
                  {mouvements.map((m) => (
                    <tr key={m.id} className="border-t border-border hover:bg-muted/30">
                      <td className="px-4 py-2.5 text-xs text-muted-foreground whitespace-nowrap">{dateCourte(m.date)}</td>
                      <td className="px-4 py-2.5"><Badge variant="outline" className="text-xs">{TYPE_LABEL[m.type] ?? m.type}</Badge></td>
                      <td className="px-4 py-2.5 text-muted-foreground">{MODE_LABEL[m.mode] ?? m.mode}</td>
                      <td className="px-4 py-2.5">{m.libelle}</td>
                      <td className={`px-4 py-2.5 text-right font-mono font-semibold ${Number(m.montant) >= 0 ? "text-success" : "text-destructive"}`}>
                        {Number(m.montant) >= 0 ? "+" : ""}{fcfa(Number(m.montant))}
                      </td>
                    </tr>
                  ))}
                  {mouvements.length === 0 && (
                    <tr><td colSpan={5} className="py-8 text-center text-muted-foreground">Aucun mouvement.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </TabsContent>

        {/* Règlements */}
        <TabsContent value="reglements" className="pt-3">
          <div className="surface-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/40 text-left text-xs uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">N°</th>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Client</th>
                    <th className="px-4 py-3">Mode</th>
                    <th className="px-4 py-3">Facture</th>
                    <th className="px-4 py-3 text-right">Montant</th>
                  </tr>
                </thead>
                <tbody>
                  {reglements.map((r) => (
                    <tr key={r.id} className="border-t border-border hover:bg-muted/30">
                      <td className="px-4 py-2.5 font-mono text-xs">{r.numero}</td>
                      <td className="px-4 py-2.5 text-xs text-muted-foreground whitespace-nowrap">{dateCourte(r.date)}</td>
                      <td className="px-4 py-2.5 font-medium">{r.client_nom}</td>
                      <td className="px-4 py-2.5 text-muted-foreground">{MODE_LABEL[r.mode] ?? r.mode}</td>
                      <td className="px-4 py-2.5 font-mono text-xs text-muted-foreground">{r.facture_numero || "—"}</td>
                      <td className="px-4 py-2.5 text-right font-mono font-semibold text-success">{fcfa(Number(r.montant))}</td>
                    </tr>
                  ))}
                  {reglements.length === 0 && (
                    <tr><td colSpan={6} className="py-8 text-center text-muted-foreground">Aucun règlement.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </TabsContent>

        {/* Dettes */}
        <TabsContent value="dettes" className="pt-3 space-y-4">
          {/* Clients en compte */}
          <div className="surface-card overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-border">
              <div className="flex items-center gap-2">
                <CreditCard className="h-4 w-4 text-amber-600" />
                <h3 className="font-semibold text-sm">Créances clients</h3>
                <Badge variant="outline" className="text-xs">{clientsEnDette.length}</Badge>
              </div>
              {clientsEnDette.length > 0 && (
                <span className="font-mono font-bold text-amber-600 text-sm">
                  {fcfa(clientsEnDette.reduce((s, c) => s + Number(c.solde_du), 0))}
                </span>
              )}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/40 text-left text-xs uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2.5">Client</th>
                    <th className="px-4 py-2.5">Catégorie</th>
                    <th className="px-4 py-2.5 text-right">Solde dû</th>
                    {peutFaireReglement && <th className="px-4 py-2.5 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody>
                  {loadingClients ? (
                    <tr><td colSpan={4} className="py-8 text-center text-muted-foreground">
                      <Loader2 className="h-4 w-4 animate-spin inline mr-2" />Chargement…
                    </td></tr>
                  ) : clientsEnDette.length === 0 ? (
                    <tr><td colSpan={4} className="py-6 text-center text-muted-foreground text-sm">✓ Aucun solde en attente.</td></tr>
                  ) : clientsEnDette.map((c) => (
                    <tr key={c.id} className="border-t border-border hover:bg-muted/30">
                      <td className="px-4 py-2.5">
                        <div className="font-medium">{c.nom}</div>
                        <div className="font-mono text-xs text-muted-foreground">{c.code}</div>
                      </td>
                      <td className="px-4 py-2.5 capitalize text-xs text-muted-foreground">{c.categorie}</td>
                      <td className="px-4 py-2.5 text-right font-mono font-bold text-destructive">{fcfa(c.solde_du)}</td>
                      {peutFaireReglement && (
                        <td className="px-4 py-2.5 text-right">
                          <ReglementRapideBtn client={c} onSaved={afterPaiement} />
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Fournisseurs à payer */}
          <div className="surface-card overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-border">
              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-destructive" />
                <h3 className="font-semibold text-sm">Encours fournisseurs</h3>
                <Badge variant="outline" className="text-xs">{fournisseursEnDette.length}</Badge>
              </div>
              {fournisseursEnDette.length > 0 && (
                <span className="font-mono font-bold text-destructive text-sm">
                  {fcfa(fournisseursEnDette.reduce((s, f) => s + Number(f.encours), 0))}
                </span>
              )}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/40 text-left text-xs uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2.5">Fournisseur</th>
                    <th className="px-4 py-2.5">Ville</th>
                    <th className="px-4 py-2.5 text-right">Encours dû</th>
                    {peutFaireReglement && <th className="px-4 py-2.5 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody>
                  {loadingFournisseurs ? (
                    <tr><td colSpan={4} className="py-8 text-center text-muted-foreground">
                      <Loader2 className="h-4 w-4 animate-spin inline mr-2" />Chargement…
                    </td></tr>
                  ) : fournisseursEnDette.length === 0 ? (
                    <tr><td colSpan={4} className="py-6 text-center text-muted-foreground text-sm">✓ Aucun encours fournisseur.</td></tr>
                  ) : fournisseursEnDette.map((f) => (
                    <tr key={f.id} className="border-t border-border hover:bg-muted/30">
                      <td className="px-4 py-2.5">
                        <div className="font-medium">{f.nom}</div>
                        <div className="font-mono text-xs text-muted-foreground">{f.code}</div>
                      </td>
                      <td className="px-4 py-2.5 text-xs text-muted-foreground">{f.ville || "—"}</td>
                      <td className="px-4 py-2.5 text-right font-mono font-bold text-destructive">{fcfa(f.encours)}</td>
                      {peutFaireReglement && (
                        <td className="px-4 py-2.5 text-right">
                          <PaiementFournisseurRapideBtn fournisseur={f} onSaved={afterPaiement} />
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </TabsContent>

        {/* Sessions */}
        <TabsContent value="sessions" className="pt-3">
          <div className="surface-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/40 text-left text-xs uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">N°</th>
                    <th className="px-4 py-3">Caissier</th>
                    <th className="px-4 py-3">Ouverture</th>
                    <th className="px-4 py-3">Fermeture</th>
                    <th className="px-4 py-3 text-right">Fond initial</th>
                    <th className="px-4 py-3 text-right">Fond compté</th>
                    <th className="px-4 py-3 text-right">Écart</th>
                    <th className="px-4 py-3">Statut</th>
                  </tr>
                </thead>
                <tbody>
                  {sessions.map((s) => (
                    <tr key={s.id} className="border-t border-border hover:bg-muted/30">
                      <td className="px-4 py-2.5 font-mono text-xs font-semibold">{s.numero}</td>
                      <td className="px-4 py-2.5">{s.utilisateur_nom}</td>
                      <td className="px-4 py-2.5 text-xs text-muted-foreground whitespace-nowrap">{dateCourte(s.ouverture_at)}</td>
                      <td className="px-4 py-2.5 text-xs text-muted-foreground whitespace-nowrap">{s.fermeture_at ? dateCourte(s.fermeture_at) : "—"}</td>
                      <td className="px-4 py-2.5 text-right font-mono">{fcfa(Number(s.fond_initial))}</td>
                      <td className="px-4 py-2.5 text-right font-mono">{s.fond_compte != null ? fcfa(Number(s.fond_compte)) : "—"}</td>
                      <td className={`px-4 py-2.5 text-right font-mono font-semibold ${s.ecart != null && Number(s.ecart) !== 0 ? "text-destructive" : "text-success"}`}>
                        {s.ecart != null ? (Number(s.ecart) >= 0 ? "+" : "") + fcfa(Number(s.ecart)) : "—"}
                      </td>
                      <td className="px-4 py-2.5">
                        <Badge variant="outline" className={s.statut === "ouverte"
                          ? "border-success/30 bg-success/10 text-success text-xs"
                          : "text-xs"}>
                          {s.statut === "ouverte" ? "Ouverte" : "Fermée"}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                  {sessions.length === 0 && (
                    <tr><td colSpan={8} className="py-8 text-center text-muted-foreground">Aucune session.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </TabsContent>
      </Tabs>

      {/* ── Dialogs ──────────────────────────────────────────────────────── */}

      {/* Ouvrir session */}
      <Dialog open={showOuvrir} onOpenChange={(o) => { if (!loading) setShowOuvrir(o); }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Unlock className="h-5 w-5 text-success" /> Ouvrir la caisse
            </DialogTitle>
            <DialogDescription>Saisissez le montant d'espèces en caisse au départ.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1.5">
              <Label>Fonds initial (FCFA) *</Label>
              <Input type="number" min={0} value={fondInitial}
                onChange={(e) => setFondInitial(e.target.value)}
                placeholder="Ex : 50 000" autoFocus
                onKeyDown={(e) => e.key === "Enter" && ouvrirSession()} />
              <p className="text-xs text-muted-foreground">
                Cash physiquement présent en caisse à l'ouverture.
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" className="cursor-pointer" onClick={() => setShowOuvrir(false)} disabled={loading}>Annuler</Button>
            <Button className="cursor-pointer bg-success hover:bg-success/90" onClick={ouvrirSession} disabled={loading}>
              <Unlock className="mr-2 h-4 w-4" /> {loading ? "Ouverture…" : "Ouvrir la session"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Fermer session */}
      {sessionActive && (
        <FermerSessionDialog
          open={showFermer}
          onClose={() => setShowFermer(false)}
          session={sessionActive}
          bilan={bilan}
          onFerme={() => { refSess(); refMvt(); setShowFermer(false); setBilan(null); }}
        />
      )}

      {/* Mouvement manuel */}
      <NouveauMouvementDialog
        open={showNewMvt}
        onClose={() => setShowNewMvt(false)}
        sessionId={sessionActive?.id}
        onSaved={() => { refMvt(); refSess(); setShowNewMvt(false); }}
      />

      {/* Règlement client — TOUS clients, avec et sans dette */}
      <ReglementClientDialog
        open={showReglement}
        onClose={() => setShowReglement(false)}
        clients={clientsTries}
        loadingClients={loadingClients}
        onSaved={() => { afterPaiement(); setShowReglement(false); }}
      />

      {/* Paiement fournisseur */}
      <PaiementFournisseurDialog
        open={showPaiFrn}
        onClose={() => setShowPaiFrn(false)}
        fournisseurs={fournisseursTries}
        loadingFournisseurs={loadingFournisseurs}
        onSaved={() => { afterPaiement(); setShowPaiFrn(false); }}
      />
    </div>
  );
}

// ─── Bouton règlement rapide dans tableau dettes ──────────────────────────────
function ReglementRapideBtn({ client, onSaved }: { client: Client; onSaved: () => void }) {
  const [show, setShow] = useState(false);
  const [form, setForm] = useState({ montant: "", mode: "especes", notes: "", facture_numero: "" });
  const [loading, setLoading] = useState(false);

  const save = async () => {
    const m = Number(form.montant);
    if (!m || m <= 0) { toast.error("Montant invalide."); return; }
    setLoading(true);
    try {
      await api.post(`/clients/${client.id}/payer/`, { ...form, montant: m });
      toast.success(`${fcfa(m)} encaissé de ${client.nom}.`);
      setShow(false);
      setForm({ montant: "", mode: "especes", notes: "", facture_numero: "" });
      onSaved();
    } catch (e: any) { toast.error(e.message ?? "Erreur."); }
    finally { setLoading(false); }
  };

  return (
    <>
      <Button size="sm" className="cursor-pointer h-7 text-xs gap-1 bg-success hover:bg-success/90"
        onClick={() => setShow(true)}>
        <ArrowUpRight className="h-3 w-3" /> Encaisser
      </Button>
      <Dialog open={show} onOpenChange={(o) => !loading && setShow(o)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CreditCard className="h-4 w-4 text-success" /> Règlement — {client.nom}
            </DialogTitle>
            <DialogDescription>
              Solde dû : <strong className="text-destructive font-mono">{fcfa(client.solde_du)}</strong>
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1.5">
              <Label>Montant (FCFA) *</Label>
              <Input type="number" min={1} value={form.montant}
                onChange={(e) => setForm((f) => ({ ...f, montant: e.target.value }))}
                placeholder={String(client.solde_du)} autoFocus />
            </div>
            <div className="space-y-1.5">
              <Label>Mode</Label>
              <Select value={form.mode} onValueChange={(v) => setForm((f) => ({ ...f, mode: v }))}>
                <SelectTrigger className="cursor-pointer"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="especes">Espèces</SelectItem>
                  <SelectItem value="mobile_money">Mobile Money</SelectItem>
                  <SelectItem value="virement">Virement</SelectItem>
                  <SelectItem value="cheque">Chèque</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>N° facture <span className="text-muted-foreground">(optionnel)</span></Label>
              <Input value={form.facture_numero} onChange={(e) => setForm((f) => ({ ...f, facture_numero: e.target.value }))} placeholder="FAC-2026-XXXXX" />
            </div>
            <div className="space-y-1.5">
              <Label>Notes</Label>
              <Input value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} placeholder="Acompte, solde…" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" className="cursor-pointer" onClick={() => setShow(false)} disabled={loading}>Annuler</Button>
            <Button className="cursor-pointer bg-success hover:bg-success/90" onClick={save} disabled={loading}>
              {loading ? "Enregistrement…" : "Valider"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

// ─── Bouton paiement fournisseur rapide ───────────────────────────────────────
function PaiementFournisseurRapideBtn({ fournisseur, onSaved }: { fournisseur: Fournisseur; onSaved: () => void }) {
  const [show, setShow] = useState(false);
  const [form, setForm] = useState({ montant: "", mode: "virement", reference: "", notes: "" });
  const [loading, setLoading] = useState(false);

  const save = async () => {
    const m = Number(form.montant);
    if (!m || m <= 0) { toast.error("Montant invalide."); return; }
    setLoading(true);
    try {
      await api.post(`/fournisseurs/${fournisseur.id}/payer/`, { ...form, montant: m });
      toast.success(`Paiement de ${fcfa(m)} enregistré pour ${fournisseur.nom}.`);
      setShow(false);
      setForm({ montant: "", mode: "virement", reference: "", notes: "" });
      onSaved();
    } catch (e: any) { toast.error(e.message ?? "Erreur."); }
    finally { setLoading(false); }
  };

  return (
    <>
      <Button size="sm" variant="outline"
        className="cursor-pointer h-7 text-xs gap-1 border-destructive/40 text-destructive hover:bg-destructive/10"
        onClick={() => setShow(true)}>
        <ArrowUpRight className="h-3 w-3" /> Payer
      </Button>
      <Dialog open={show} onOpenChange={(o) => !loading && setShow(o)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Building2 className="h-4 w-4 text-destructive" /> Paiement — {fournisseur.nom}
            </DialogTitle>
            <DialogDescription>
              Encours dû : <strong className="text-destructive font-mono">{fcfa(fournisseur.encours)}</strong>
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1.5">
              <Label>Montant (FCFA) *</Label>
              <Input type="number" min={1} value={form.montant}
                onChange={(e) => setForm((f) => ({ ...f, montant: e.target.value }))}
                placeholder={String(fournisseur.encours)} autoFocus />
            </div>
            <div className="space-y-1.5">
              <Label>Mode</Label>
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
            <div className="space-y-1.5">
              <Label>Référence (N° virement / chèque)</Label>
              <Input value={form.reference} onChange={(e) => setForm((f) => ({ ...f, reference: e.target.value }))} placeholder="REF-XXXXX" />
            </div>
            <div className="space-y-1.5">
              <Label>Notes</Label>
              <Input value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" className="cursor-pointer" onClick={() => setShow(false)} disabled={loading}>Annuler</Button>
            <Button className="cursor-pointer bg-destructive hover:bg-destructive/90 text-white" onClick={save} disabled={loading}>
              {loading ? "Enregistrement…" : "Valider le paiement"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

// ─── Fermeture session — montant OBLIGATOIRE + motif si écart ────────────────
function FermerSessionDialog({ open, onClose, session, bilan, onFerme }: any) {
  const [fondCompte, setFondCompte] = useState("");
  const [motifEcart, setMotifEcart] = useState("");
  const [erreur,     setErreur]     = useState("");
  const [loading,    setLoading]    = useState(false);

  // Reset systématique à chaque ouverture du dialog
  useEffect(() => {
    if (open) { setFondCompte(""); setMotifEcart(""); setErreur(""); }
  }, [open]);

  const theorique   = bilan?.theorique_especes ?? 0;
  const compteNum   = parseFloat(fondCompte);
  const montantOk   = fondCompte.trim() !== "" && !isNaN(compteNum) && compteNum >= 0;
  const ecart       = montantOk ? compteNum - theorique : null;
  const ecartSignif = ecart !== null && Math.abs(ecart) >= 1;
  const peutFermer  = montantOk && (!ecartSignif || motifEcart.trim() !== "");

  const fermer = async () => {
    if (!montantOk) {
      setErreur("⛔ Vous devez saisir le montant compté physiquement en caisse.");
      return;
    }
    if (ecartSignif && !motifEcart.trim()) {
      setErreur("⛔ Un écart a été détecté — vous devez expliquer la raison.");
      return;
    }
    setErreur("");
    setLoading(true);
    try {
      await api.post(`/tresorerie/sessions/${session.id}/fermer/`, {
        fond_compte: compteNum,
        motif_ecart: motifEcart,
      });
      toast.success("Session fermée. Bilan enregistré.");
      onFerme();
    } catch (e: any) {
      toast.error(e.message ?? "Erreur lors de la fermeture.");
    } finally { setLoading(false); }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Lock className="h-5 w-5 text-primary" /> Fermeture de caisse — {session?.numero}
          </DialogTitle>
          <DialogDescription>
            Comptez vos espèces physiques et comparez au montant théorique.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {/* Récapitulatif */}
          {bilan && (
            <div className="rounded-lg border border-border bg-muted/30 p-4 space-y-1.5 text-sm">
              <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Récapitulatif session</div>
              <div className="flex justify-between"><span>Fond initial</span><span className="font-mono">{fcfa(Math.round(bilan.fond_initial))}</span></div>
              <div className="flex justify-between text-success"><span>+ Entrées espèces</span><span className="font-mono">{fcfa(Math.round(bilan.entrees?.especes ?? 0))}</span></div>
              <div className="flex justify-between text-destructive"><span>− Sorties espèces</span><span className="font-mono">{fcfa(Math.round(bilan.sorties_especes ?? 0))}</span></div>
              <div className="flex justify-between border-t border-border pt-2 font-bold text-base">
                <span>Espèces théoriques</span>
                <span className="font-mono">{fcfa(Math.round(theorique))}</span>
              </div>
              <div className="flex justify-between text-info"><span>+ Mobile Money</span><span className="font-mono">{fcfa(Math.round(bilan.entrees?.mobile_money ?? 0))}</span></div>
              <div className="flex justify-between text-primary"><span>+ Virements</span><span className="font-mono">{fcfa(Math.round(bilan.entrees?.virement ?? 0))}</span></div>
              <div className="flex justify-between text-xs text-muted-foreground border-t border-border pt-1 mt-1">
                <span>Transactions</span><span>{bilan.nb_transactions}</span>
              </div>
            </div>
          )}

          {/* Montant physique — OBLIGATOIRE */}
          <div className="space-y-1.5">
            <Label className="flex items-center gap-1 font-semibold">
              Espèces comptées physiquement (FCFA)
              <span className="text-destructive">*</span>
            </Label>
            <Input
              type="number" min={0}
              value={fondCompte}
              onChange={(e) => { setFondCompte(e.target.value); setErreur(""); }}
              placeholder={`Montant théorique : ${fcfa(Math.round(theorique))}`}
              className={!fondCompte && erreur ? "border-destructive" : ""}
              autoFocus
            />
            <p className="text-xs text-muted-foreground">
              Comptez les billets et pièces en caisse et saisissez le total exact.
            </p>
          </div>

          {/* Résultat comparaison */}
          {montantOk && ecart !== null && (
            <div className={`flex items-center justify-between rounded-lg px-4 py-3 font-semibold text-sm ${Math.abs(ecart) < 1 ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive"}`}>
              <span>{Math.abs(ecart) < 1 ? "✓ Caisse équilibrée" : "⚠ Écart détecté"}</span>
              <span className="font-mono text-base">{ecart >= 0 ? "+" : ""}{fcfa(Math.round(ecart))}</span>
            </div>
          )}

          {/* Motif — OBLIGATOIRE si écart */}
          {ecartSignif && (
            <div className="space-y-1.5">
              <Label className="flex items-center gap-1 text-destructive font-semibold">
                Motif de l'écart <span>*</span>
              </Label>
              <Input
                value={motifEcart}
                onChange={(e) => { setMotifEcart(e.target.value); setErreur(""); }}
                placeholder="Ex : Monnaie rendue arrondie, erreur de saisie, oubli de caisse…"
                className={!motifEcart && erreur ? "border-destructive" : ""}
              />
              <p className="text-xs text-muted-foreground">
                Ce motif sera archivé dans le bilan de session.
              </p>
            </div>
          )}

          {/* Message d'erreur */}
          {erreur && (
            <div className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive font-medium">
              {erreur}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" className="cursor-pointer" onClick={onClose} disabled={loading}>
            Annuler
          </Button>
          <Button className="cursor-pointer" onClick={fermer} disabled={loading || !peutFermer}>
            <Lock className="mr-2 h-4 w-4" />
            {loading ? "Fermeture…" : "Confirmer la fermeture"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Dialog règlement client — avec factures impayées + solde avant/après ─────
function ReglementClientDialog({ open, onClose, clients, loadingClients, onSaved }: any) {
  const [form, setForm]   = useState({ client: "", mode: "especes", montant: "", facture_numero: "", notes: "" });
  const [loading, setLoading] = useState(false);
  const [result,  setResult]  = useState<any>(null);
  const [facturesImpayees, setFacturesImpayees] = useState<any[]>([]);
  const [loadingFac, setLoadingFac] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0); // ← force rechargement après paiement

  useEffect(() => {
    if (open) { setForm({ client: "", mode: "especes", montant: "", facture_numero: "", notes: "" }); setResult(null); setFacturesImpayees([]); setRefreshKey(0); }
  }, [open]);

  const clientChoisi: Client | undefined = clients.find((c: Client) => c.id === form.client);

  // Charger les factures impayées dès qu'un client est sélectionné OU après un paiement
  useEffect(() => {
    if (!form.client) { setFacturesImpayees([]); return; }
    setLoadingFac(true);
    api.get(`/clients/${form.client}/factures_impayees/`)
      .then((d: any) => setFacturesImpayees(Array.isArray(d) ? d : []))
      .catch(() => setFacturesImpayees([]))
      .finally(() => setLoadingFac(false));
  }, [form.client, refreshKey]); // ← refreshKey relance le fetch

  const selectionnerFacture = (fac: any) => {
    setForm((f) => ({ ...f, facture_numero: fac.numero, montant: String(Math.round(fac.restant)) }));
  };

  const save = async () => {
    if (!form.client)                            { toast.error("Sélectionnez un client."); return; }
    if (!form.montant || Number(form.montant) <= 0) { toast.error("Montant invalide."); return; }
    setLoading(true);
    try {
      const res = await api.post(`/clients/${form.client}/payer/`, {
        montant:        Number(form.montant),
        mode:           form.mode,
        facture_numero: form.facture_numero,
        notes:          form.notes,
      });
      setResult(res);
      // Recharger les factures impayées pour refléter le paiement
      setRefreshKey((k) => k + 1);
      // Réinitialiser le formulaire pour un éventuel paiement suivant
      setForm((f) => ({ ...f, montant: "", facture_numero: "", notes: "" }));
      toast.success(`Règlement enregistré — N° ${(res as any).numero}`);
      onSaved();
    } catch (e: any) { toast.error(e.message ?? "Erreur."); }
    finally { setLoading(false); }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <HandCoins className="h-5 w-5 text-success" /> Règlement client
          </DialogTitle>
          <DialogDescription>Encaisser un paiement : règlement de dette ou avance sur compte.</DialogDescription>
        </DialogHeader>

        {result ? (
          // ── Récapitulatif après paiement ──────────────────────────────────
          <div className="space-y-4 py-2">
            <div className="rounded-lg bg-success/10 border border-success/30 p-4 space-y-3">
              <div className="flex items-center gap-2 font-semibold text-success">
                <CreditCard className="h-4 w-4" /> Règlement enregistré
              </div>
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div className="text-muted-foreground">N° paiement</div>
                <div className="font-mono font-semibold">{result.numero}</div>
                <div className="text-muted-foreground">Montant encaissé</div>
                <div className="font-mono font-bold text-success">{fcfa(result.montant)}</div>
                <div className="text-muted-foreground">Solde avant</div>
                <div className={`font-mono ${result.solde_avant > 0 ? "text-destructive" : "text-muted-foreground"}`}>{fcfa(result.solde_avant)}</div>
                <div className="text-muted-foreground">Solde après</div>
                <div className={`font-mono font-semibold ${result.solde_apres > 0 ? "text-amber-600" : result.solde_apres < 0 ? "text-info" : "text-success"}`}>
                  {result.solde_apres < 0 ? `Crédit : ${fcfa(Math.abs(result.solde_apres))}` : fcfa(result.solde_apres)}
                </div>
                <div className="text-muted-foreground">Fidélité</div>
                <div className="font-mono">{result.points_fidelite} pts · <Badge variant="outline" className="text-xs">{result.niveau_fidelite}</Badge></div>
              </div>
            </div>
            <DialogFooter>
              <Button className="cursor-pointer w-full" onClick={() => { setResult(null); onClose(); }}>Fermer</Button>
            </DialogFooter>
          </div>
        ) : (
          // ── Formulaire ────────────────────────────────────────────────────
          <div className="space-y-4 py-2">
            {/* Client */}
            <div className="space-y-1.5">
              <Label>Client * <span className="text-muted-foreground text-xs">({clients.length} disponible{clients.length > 1 ? "s" : ""})</span></Label>
              {loadingClients ? (
                <div className="flex items-center gap-2 text-sm text-muted-foreground py-2">
                  <Loader2 className="h-4 w-4 animate-spin" /> Chargement…
                </div>
              ) : (
                <Select value={form.client} onValueChange={(v) => setForm((f) => ({ ...f, client: v, montant: "", facture_numero: "" }))}>
                  <SelectTrigger className="cursor-pointer"><SelectValue placeholder="Choisir un client…" /></SelectTrigger>
                  <SelectContent>
                    {clients.map((c: Client) => (
                      <SelectItem key={c.id} value={c.id}>
                        <span className="font-medium">{c.nom}</span>
                        {Number(c.solde_du) > 0
                          ? <span className="ml-2 font-mono text-xs text-destructive">doit {fcfa(c.solde_du)}</span>
                          : Number(c.solde_du) < 0
                          ? <span className="ml-2 font-mono text-xs text-info">crédit {fcfa(Math.abs(c.solde_du))}</span>
                          : <span className="ml-2 text-xs text-muted-foreground">à jour</span>
                        }
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>

            {/* Solde client */}
            {clientChoisi && (
              <div className={`rounded-md px-3 py-2 text-sm ${Number(clientChoisi.solde_du) > 0 ? "bg-destructive/10" : Number(clientChoisi.solde_du) < 0 ? "bg-info/10" : "bg-success/10"}`}>
                {Number(clientChoisi.solde_du) > 0
                  ? <>Solde dû : <strong className="text-destructive font-mono">{fcfa(clientChoisi.solde_du)}</strong></>
                  : Number(clientChoisi.solde_du) < 0
                  ? <>Crédit disponible : <strong className="text-info font-mono">{fcfa(Math.abs(clientChoisi.solde_du))}</strong> — le client est en avance</>
                  : <span className="text-success">✓ Compte à jour — paiement crédité pour un futur achat</span>
                }
              </div>
            )}

            {/* Factures impayées */}
            {clientChoisi && (loadingFac ? (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" /> Chargement des factures…
              </div>
            ) : facturesImpayees.length > 0 && (
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground uppercase tracking-wider">Factures à régler ({facturesImpayees.length})</Label>
                <div className="rounded-md border border-border divide-y divide-border max-h-36 overflow-y-auto">
                  {facturesImpayees.map((fac: any) => (
                    <button key={fac.id} onClick={() => selectionnerFacture(fac)}
                      className={`w-full cursor-pointer text-left px-3 py-2 text-xs hover:bg-muted/40 transition-colors flex items-center justify-between gap-3
                        ${form.facture_numero === fac.numero ? "bg-primary/10 border-l-2 border-primary" : ""}`}>
                      <div>
                        <span className="font-mono font-semibold">{fac.numero}</span>
                        <span className="ml-2 text-muted-foreground">{new Date(fac.date).toLocaleDateString("fr-FR")}</span>
                      </div>
                      <div className="text-right">
                        <div className="text-destructive font-mono font-bold">Restant : {fcfa(fac.restant)}</div>
                        <div className="text-muted-foreground">Total : {fcfa(fac.total_ttc)}</div>
                      </div>
                    </button>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground">Cliquez sur une facture pour pré-remplir le montant.</p>
              </div>
            ))}

            {/* N° facture manuel */}
            <div className="space-y-1.5">
              <Label>N° facture <span className="text-muted-foreground">(optionnel)</span></Label>
              <Input value={form.facture_numero} onChange={(e) => setForm((f) => ({ ...f, facture_numero: e.target.value }))} placeholder="FAC-2026-XXXXX" />
            </div>

            {/* Montant */}
            <div className="space-y-1.5">
              <Label>Montant (FCFA) *</Label>
              <Input type="number" min={1} value={form.montant}
                onChange={(e) => setForm((f) => ({ ...f, montant: e.target.value }))}
                placeholder={clientChoisi && Number(clientChoisi.solde_du) > 0 ? `Solde : ${fcfa(clientChoisi.solde_du)}` : "Montant à encaisser"} />
              {form.montant && clientChoisi && Number(form.montant) > Number(clientChoisi.solde_du) && (
                <p className="text-xs text-amber-600">
                  ⚠ Dépasse la dette — crédit de {fcfa(Number(form.montant) - Number(clientChoisi.solde_du))} sur le compte.
                </p>
              )}
            </div>

            {/* Mode */}
            <div className="space-y-1.5">
              <Label>Mode de paiement</Label>
              <Select value={form.mode} onValueChange={(v) => setForm((f) => ({ ...f, mode: v }))}>
                <SelectTrigger className="cursor-pointer"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="especes">Espèces</SelectItem>
                  <SelectItem value="mobile_money">Mobile Money</SelectItem>
                  <SelectItem value="virement">Virement</SelectItem>
                  <SelectItem value="cheque">Chèque</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Notes */}
            <div className="space-y-1.5">
              <Label>Notes <span className="text-muted-foreground">(optionnel)</span></Label>
              <Input value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} placeholder="Acompte, solde total, avance…" />
            </div>

            <DialogFooter>
              <Button variant="outline" className="cursor-pointer" onClick={onClose} disabled={loading}>Annuler</Button>
              <Button className="cursor-pointer bg-success hover:bg-success/90" onClick={save} disabled={loading}>
                {loading ? "Enregistrement…" : "Valider le règlement"}
              </Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
// ─── Dialog paiement fournisseur global ───────────────────────────────────────
function PaiementFournisseurDialog({ open, onClose, fournisseurs, loadingFournisseurs, onSaved }: any) {
  const [form, setForm]   = useState({ fournisseur: "", mode: "virement", montant: "", reference: "", notes: "", commande_numero: "" });
  const [loading, setLoading] = useState(false);
  const [result,  setResult]  = useState<any>(null);
  const [commandesImpayees, setCommandesImpayees] = useState<any[]>([]);
  const [loadingCmd, setLoadingCmd] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0); // ← force rechargement après paiement

  useEffect(() => {
    if (open) { setForm({ fournisseur: "", mode: "virement", montant: "", reference: "", notes: "", commande_numero: "" }); setResult(null); setCommandesImpayees([]); setRefreshKey(0); }
  }, [open]);

  const frnChoisi: Fournisseur | undefined = fournisseurs.find((f: Fournisseur) => f.id === form.fournisseur);

  // Charger les commandes impayées dès qu'un fournisseur est sélectionné OU après un paiement
  useEffect(() => {
    if (!form.fournisseur) { setCommandesImpayees([]); return; }
    setLoadingCmd(true);
    api.get(`/fournisseurs/${form.fournisseur}/commandes_impayees/`)
      .then((d: any) => setCommandesImpayees(Array.isArray(d) ? d : []))
      .catch(() => setCommandesImpayees([]))
      .finally(() => setLoadingCmd(false));
  }, [form.fournisseur, refreshKey]); // ← refreshKey relance le fetch

  const selectionnerCommande = (cmd: any) => {
    setForm((f) => ({ ...f, commande_numero: cmd.numero, montant: String(Math.round(cmd.restant)) }));
  };

  const save = async () => {
    if (!form.fournisseur)                          { toast.error("Sélectionnez un fournisseur."); return; }
    if (!form.montant || Number(form.montant) <= 0) { toast.error("Montant invalide."); return; }
    setLoading(true);
    try {
      const res = await api.post(`/fournisseurs/${form.fournisseur}/payer/`, {
        montant:          Number(form.montant),
        mode:             form.mode,
        reference:        form.reference,
        notes:            form.notes,
        commande_numero:  form.commande_numero,
      });
      setResult(res);
      // Recharger les commandes impayées pour refléter le paiement
      setRefreshKey((k) => k + 1);
      // Réinitialiser pour un éventuel paiement suivant
      setForm((f) => ({ ...f, montant: "", reference: "", notes: "", commande_numero: "" }));
      toast.success(`Paiement enregistré — N° ${(res as any).numero}`);
      onSaved();
    } catch (e: any) { toast.error(e.message ?? "Erreur."); }
    finally { setLoading(false); }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Building2 className="h-5 w-5 text-destructive" /> Paiement fournisseur
          </DialogTitle>
          <DialogDescription>Régler un encours ou une commande fournisseur.</DialogDescription>
        </DialogHeader>

        {result ? (
          // ── Récapitulatif après paiement ──────────────────────────────────
          <div className="space-y-4 py-2">
            <div className="rounded-lg bg-destructive/10 border border-destructive/30 p-4 space-y-3">
              <div className="flex items-center gap-2 font-semibold text-destructive">
                <Building2 className="h-4 w-4" /> Paiement enregistré
              </div>
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div className="text-muted-foreground">N° paiement</div>
                <div className="font-mono font-semibold">{result.numero}</div>
                <div className="text-muted-foreground">Montant payé</div>
                <div className="font-mono font-bold text-destructive">{fcfa(result.montant)}</div>
                <div className="text-muted-foreground">Encours avant</div>
                <div className="font-mono text-destructive">{fcfa(result.encours_avant)}</div>
                <div className="text-muted-foreground">Encours après</div>
                <div className={`font-mono font-semibold ${result.encours_apres > 0 ? "text-amber-600" : "text-success"}`}>
                  {fcfa(result.encours_apres)}
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button className="cursor-pointer w-full" onClick={() => { setResult(null); onClose(); }}>Fermer</Button>
            </DialogFooter>
          </div>
        ) : (
          // ── Formulaire ────────────────────────────────────────────────────
          <div className="space-y-4 py-2">
            {/* Fournisseur */}
            <div className="space-y-1.5">
              <Label>Fournisseur * <span className="text-muted-foreground text-xs">({fournisseurs.length} disponible{fournisseurs.length > 1 ? "s" : ""})</span></Label>
              {loadingFournisseurs ? (
                <div className="flex items-center gap-2 text-sm text-muted-foreground py-2">
                  <Loader2 className="h-4 w-4 animate-spin" /> Chargement…
                </div>
              ) : (
                <Select value={form.fournisseur} onValueChange={(v) => setForm((f) => ({ ...f, fournisseur: v, montant: "", commande_numero: "" }))}>
                  <SelectTrigger className="cursor-pointer"><SelectValue placeholder="Choisir un fournisseur…" /></SelectTrigger>
                  <SelectContent>
                    {fournisseurs.map((f: Fournisseur) => (
                      <SelectItem key={f.id} value={f.id}>
                        <span className="font-medium">{f.nom}</span>
                        {Number(f.encours) > 0 && (
                          <span className="ml-2 font-mono text-xs text-destructive">dû {fcfa(f.encours)}</span>
                        )}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>

            {/* Encours */}
            {frnChoisi && (
              <div className={`rounded-md px-3 py-2 text-sm ${Number(frnChoisi.encours) > 0 ? "bg-destructive/10" : "bg-muted/40"}`}>
                {Number(frnChoisi.encours) > 0
                  ? <>Encours total dû : <strong className="text-destructive font-mono">{fcfa(frnChoisi.encours)}</strong></>
                  : <span className="text-muted-foreground">Aucun encours — paiement anticipé possible.</span>
                }
              </div>
            )}

            {/* Commandes impayées */}
            {frnChoisi && (loadingCmd ? (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" /> Chargement des commandes…
              </div>
            ) : commandesImpayees.length > 0 && (
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground uppercase tracking-wider">Commandes à régler ({commandesImpayees.length})</Label>
                <div className="rounded-md border border-border divide-y divide-border max-h-40 overflow-y-auto">
                  {commandesImpayees.map((cmd: any) => (
                    <button key={cmd.id} onClick={() => selectionnerCommande(cmd)}
                      className={`w-full cursor-pointer text-left px-3 py-2 text-xs hover:bg-muted/40 transition-colors flex items-center justify-between gap-3
                        ${form.commande_numero === cmd.numero ? "bg-destructive/10 border-l-2 border-destructive" : ""}`}>
                      <div>
                        <span className="font-mono font-semibold">{cmd.numero}</span>
                        <span className="ml-2 text-muted-foreground">{new Date(cmd.date).toLocaleDateString("fr-FR")}</span>
                        <Badge variant="outline" className="ml-2 text-[10px]">{cmd.statut}</Badge>
                      </div>
                      <div className="text-right">
                        <div className="text-destructive font-mono font-bold">Restant : {fcfa(cmd.restant)}</div>
                        <div className="text-muted-foreground">Total : {fcfa(cmd.total_ttc)}</div>
                      </div>
                    </button>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground">Cliquez sur une commande pour pré-remplir le montant.</p>
              </div>
            ))}

            {/* Montant */}
            <div className="space-y-1.5">
              <Label>Montant (FCFA) *</Label>
              <Input type="number" min={1} value={form.montant}
                onChange={(e) => setForm((f) => ({ ...f, montant: e.target.value }))}
                placeholder={frnChoisi && Number(frnChoisi.encours) > 0 ? String(frnChoisi.encours) : "Montant à payer"} />
            </div>

            {/* Mode */}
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

            {/* Référence */}
            <div className="space-y-1.5">
              <Label>Référence (N° virement / chèque) <span className="text-muted-foreground">(optionnel)</span></Label>
              <Input value={form.reference} onChange={(e) => setForm((f) => ({ ...f, reference: e.target.value }))} placeholder="REF-2026-XXXXX" />
            </div>

            {/* Notes */}
            <div className="space-y-1.5">
              <Label>Notes <span className="text-muted-foreground">(optionnel)</span></Label>
              <Input value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} />
            </div>

            <DialogFooter>
              <Button variant="outline" className="cursor-pointer" onClick={onClose} disabled={loading}>Annuler</Button>
              <Button className="cursor-pointer bg-destructive hover:bg-destructive/90 text-white" onClick={save} disabled={loading}>
                {loading ? "Enregistrement…" : "Valider le paiement"}
              </Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

// ─── Dialog mouvement manuel ──────────────────────────────────────────────────
function NouveauMouvementDialog({ open, onClose, sessionId, onSaved }: any) {
  const [form, setForm] = useState({ type: "depense", mode: "especes", libelle: "", montant: "", reference: "" });

  const save = async () => {
    if (!form.libelle.trim() || !form.montant) { toast.error("Libellé et montant obligatoires."); return; }
    const montant = ["depense", "retrait"].includes(form.type)
      ? -Math.abs(Number(form.montant))
      : Math.abs(Number(form.montant));
    try {
      await api.post("/tresorerie/mouvements/", { ...form, montant, session: sessionId });
      toast.success("Mouvement enregistré.");
      setForm({ type: "depense", mode: "especes", libelle: "", montant: "", reference: "" });
      onSaved();
    } catch (e: any) { toast.error(e.message ?? "Erreur."); }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader><DialogTitle>Nouveau mouvement de caisse</DialogTitle></DialogHeader>
        <div className="space-y-3 py-2">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Type</Label>
              <Select value={form.type} onValueChange={(v) => setForm((f) => ({ ...f, type: v }))}>
                <SelectTrigger className="cursor-pointer"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="depense">Dépense</SelectItem>
                  <SelectItem value="apport">Apport caisse</SelectItem>
                  <SelectItem value="retrait">Retrait</SelectItem>
                  <SelectItem value="transfert">Transfert</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Mode</Label>
              <Select value={form.mode} onValueChange={(v) => setForm((f) => ({ ...f, mode: v }))}>
                <SelectTrigger className="cursor-pointer"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="especes">Espèces</SelectItem>
                  <SelectItem value="mobile_money">Mobile Money</SelectItem>
                  <SelectItem value="virement">Virement</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-1.5"><Label>Libellé *</Label><Input value={form.libelle} onChange={(e) => setForm((f) => ({ ...f, libelle: e.target.value }))} /></div>
          <div className="space-y-1.5"><Label>Montant (FCFA) *</Label><Input type="number" min={0} value={form.montant} onChange={(e) => setForm((f) => ({ ...f, montant: e.target.value }))} /></div>
          <div className="space-y-1.5"><Label>Référence</Label><Input value={form.reference} onChange={(e) => setForm((f) => ({ ...f, reference: e.target.value }))} /></div>
        </div>
        <DialogFooter>
          <Button variant="outline" className="cursor-pointer" onClick={onClose}>Annuler</Button>
          <Button className="cursor-pointer" onClick={save}>Enregistrer</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
