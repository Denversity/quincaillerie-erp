import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useRef, useState } from "react";
import { Package, Plus, Search, AlertTriangle, Upload, Download, Edit2 } from "lucide-react";
import { toast } from "sonner";
import { useProduits, useCreateProduit, useUpdateProduit, useCategories } from "@/hooks/useApi";
import { fcfa } from "@/lib/format";
import { useAuth } from "@/lib/auth-context";
import { PermissionGate } from "@/components/PermissionGate";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { downloadXlsx, downloadCsv, toCsv, parseXlsxFile, type ExportFormat } from "@/lib/export";
import type { Produit } from "@/lib/types";

export const Route = createFileRoute("/_app/produits")({
  component: () => (
    <PermissionGate perm="produits.view">
      <ProduitsContent />
    </PermissionGate>
  ),
});

const UNITES = ["pce", "m", "kg", "L", "boîte", "sachet", "rouleau", "lot"];

const EMPTY_FORM = {
  nom: "", categorie: "", unite: "pce",
  prix_vente: 0, prix_achat: 0, tva: 19.25,
  stock_minimum: 5, emplacement: "",
};

function ProduitsContent() {
  const { agence, can } = useAuth();

  // ── Données depuis Django ──────────────────────────────────────────────────
  const { data: produits = [], isLoading, error, refetch } = useProduits({ agence: agence?.id });
  const { data: categories = [] } = useCategories();
  const createMut = useCreateProduit();
  const updateMut = useUpdateProduit();

  // ── État local UI ──────────────────────────────────────────────────────────
  const [q, setQ] = useState("");
  const [catFilter, setCatFilter] = useState("toutes");
  const [exportFmt, setExportFmt] = useState<ExportFormat>("csv");
  const [dialog, setDialog] = useState<"none" | "create" | "edit" | "import">("none");
  const [editing, setEditing] = useState<Produit | null>(null);
  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [importPreview, setImportPreview] = useState<Record<string, unknown>[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);

  // ── Filtrage local ─────────────────────────────────────────────────────────
  const items = useMemo(() =>
    produits
      .filter((p) => catFilter === "toutes" || p.categorie === catFilter || p.categorie_nom === catFilter)
      .filter((p) => !q.trim() || (p.nom + p.code + (p.categorie_nom ?? p.categorie ?? "")).toLowerCase().includes(q.toLowerCase())),
    [produits, catFilter, q]);

  // ── Catégories uniques pour le filtre ─────────────────────────────────────
  const catOptions = useMemo(() => {
    if (categories.length > 0) return categories.map((c: any) => c.nom);
    // Fallback depuis les produits chargés
    return [...new Set(produits.map((p) => p.categorie_nom ?? p.categorie ?? ""))].filter(Boolean);
  }, [categories, produits]);

  // ── Handlers ──────────────────────────────────────────────────────────────
  const openCreate = () => {
    setForm({ ...EMPTY_FORM, categorie: catOptions[0] ?? "Quincaillerie" });
    setEditing(null);
    setDialog("create");
  };

  const openEdit = (p: Produit) => {
    setForm({
      nom: p.nom,
      categorie: p.categorie_nom ?? p.categorie ?? "",
      unite: p.unite,
      prix_vente: p.prix_vente,
      prix_achat: p.prix_achat,
      tva: p.tva,
      stock_minimum: p.stock_minimum,
      emplacement: p.emplacement ?? "",
    });
    setEditing(p);
    setDialog("edit");
  };

  const save = async () => {
    if (!form.nom.trim()) { toast.error("Le nom est obligatoire."); return; }
    if (form.prix_vente <= 0) { toast.error("Le prix de vente doit être > 0."); return; }
    if (!form.categorie) { toast.error("La catégorie est obligatoire."); return; }
    try {
      if (dialog === "create") {
        await createMut.mutateAsync({ ...form, actif: true } as any);
        toast.success(`Article "${form.nom}" créé.`);
      } else if (editing) {
        await updateMut.mutateAsync({ id: editing.id, ...form } as any);
        toast.success("Article mis à jour.");
      }
      setDialog("none");
      refetch();
    } catch (e: any) {
      toast.error(e.message ?? "Erreur lors de l'enregistrement.");
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const rows = await parseXlsxFile(file);
      setImportPreview(rows);
      setDialog("import");
    } catch { toast.error("Impossible de lire le fichier."); }
    e.target.value = "";
  };

  const confirmImport = async () => {
    const lignesValides = importPreview
      .map((row) => ({
        nom: String(row["nom"] ?? row["Nom"] ?? row["designation"] ?? "").trim(),
        categorie: String(row["categorie"] ?? row["Catégorie"] ?? catOptions[0] ?? "Quincaillerie").trim(),
        unite: String(row["unite"] ?? row["Unité"] ?? "pce").trim() || "pce",
        prix_vente: Number(row["prix_vente"] ?? row["Prix vente"] ?? 0),
        prix_achat: Number(row["prix_achat"] ?? row["Prix achat"] ?? 0),
        tva: 19.25,
        stock_minimum: Number(row["stock_minimum"] ?? 5),
        emplacement: String(row["emplacement"] ?? "").trim(),
        actif: true,
      }))
      .filter((r) => r.nom.length > 0 && r.prix_vente > 0);

    const results = await Promise.allSettled(
      lignesValides.map((d) => createMut.mutateAsync(d as any))
    );
    const added  = results.filter((r) => r.status === "fulfilled").length;
    const failed = results.filter((r) => r.status === "rejected").length;

    setDialog("none");
    setImportPreview([]);
    refetch();
    if (failed > 0) toast.error(`${failed} article(s) n'ont pas pu être importés.`);
    if (added > 0) toast.success(`${added} article(s) importé(s) avec succès.`);
  };

  const downloadTemplate = () => {
    downloadXlsx("modele_import_produits.xlsx", [
      { nom: "Marteau 500g", categorie: "Outillage", unite: "pce", prix_vente: 3500, prix_achat: 2500, stock_minimum: 5, emplacement: "A1-E1" },
      { nom: "Tube PVC Ø32", categorie: "Plomberie", unite: "pce", prix_vente: 2750, prix_achat: 1800, stock_minimum: 10, emplacement: "B2-E1" },
    ], "Modèle");
    toast.success("Modèle Excel téléchargé.");
  };

  const handleExport = () => {
    const data = items.map((p) => ({
      code: p.code, nom: p.nom,
      categorie: p.categorie_nom ?? p.categorie,
      unite: p.unite, prix_vente: p.prix_vente, prix_achat: p.prix_achat,
      stock_actuel: p.stock_actuel, stock_minimum: p.stock_minimum,
      emplacement: p.emplacement,
    }));
    if (exportFmt === "xlsx") downloadXlsx(`produits-${agence?.code}.xlsx`, data, "Produits");
    else downloadCsv(`produits-${agence?.code}.csv`, toCsv(data));
    toast.success(`${items.length} articles exportés.`);
  };

  // ── Rendu ──────────────────────────────────────────────────────────────────
  if (error) return (
    <div className="surface-card p-8 text-center space-y-3">
      <p className="text-destructive font-medium">Erreur de chargement du catalogue.</p>
      <p className="text-sm text-muted-foreground">{(error as any)?.message}</p>
      <Button variant="outline" onClick={() => refetch()}>Réessayer</Button>
    </div>
  );

  if (isLoading) return (
    <div className="flex h-40 items-center justify-center text-muted-foreground animate-pulse">
      Chargement du catalogue…
    </div>
  );

  return (
    <div className="space-y-5">
      {/* ── En-tête ────────────────────────────────────────────────────────── */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold flex items-center gap-2">
            <Package className="h-6 w-6 text-primary" /> Catalogue produits
          </h1>
          <p className="text-sm text-muted-foreground">
            {items.length} articles · agence {agence?.code}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {can("rapports.export") && (
            <div className="flex gap-1">
              <Select value={exportFmt} onValueChange={(v) => setExportFmt(v as ExportFormat)}>
                <SelectTrigger className="h-9 w-24 text-xs cursor-pointer"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="csv">CSV</SelectItem>
                  <SelectItem value="xlsx">Excel</SelectItem>
                </SelectContent>
              </Select>
              <Button variant="outline" size="sm" className="cursor-pointer" onClick={handleExport}>
                <Download className="mr-1.5 h-4 w-4" /> Exporter
              </Button>
            </div>
          )}
          {can("produits.edit") && (
            <>
              <Button variant="outline" size="sm" className="cursor-pointer" onClick={() => fileRef.current?.click()}>
                <Upload className="mr-1.5 h-4 w-4" /> Import Excel
              </Button>
              <input ref={fileRef} type="file" accept=".xlsx,.xls" className="hidden" onChange={handleFileChange} />
              <Button size="sm" className="cursor-pointer gap-1.5" onClick={openCreate}>
                <Plus className="h-4 w-4" /> Nouvel article
              </Button>
            </>
          )}
        </div>
      </header>

      {/* ── Filtres ────────────────────────────────────────────────────────── */}
      <div className="surface-card flex flex-wrap gap-3 p-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nom, code…" className="pl-9" />
        </div>
        <Select value={catFilter} onValueChange={setCatFilter}>
          <SelectTrigger className="w-[180px] cursor-pointer"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="toutes">Toutes catégories</SelectItem>
            {catOptions.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {/* ── Tableau ────────────────────────────────────────────────────────── */}
      <div className="surface-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/30 text-left text-[11.5px] font-semibold uppercase tracking-wider text-muted-foreground">
                <th className="px-4 py-2.5">Code</th>
                <th className="px-4 py-2.5">Désignation</th>
                <th className="px-4 py-2.5">Catégorie</th>
                <th className="px-4 py-2.5">Unité</th>
                <th className="px-4 py-2.5">Empl.</th>
                <th className="px-4 py-2.5 text-right">Stock</th>
                <th className="px-4 py-2.5 text-right">P. achat</th>
                <th className="px-4 py-2.5 text-right">P. vente</th>
                <th className="px-4 py-2.5">État</th>
                {can("produits.edit") && <th className="px-4 py-2.5"></th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {items.map((p) => {
                const alerte  = p.stock_actuel > 0 && p.stock_actuel <= p.stock_minimum;
                const rupture = p.stock_actuel <= 0;
                return (
                  <tr key={p.id} className="hover:bg-muted/30">
                    <td className="px-4 py-2.5 font-mono text-[12px] font-semibold text-muted-foreground">{p.code}</td>
                    <td className="px-4 py-2.5 font-medium">{p.nom}</td>
                    <td className="px-4 py-2.5 text-muted-foreground">{p.categorie_nom ?? p.categorie}</td>
                    <td className="px-4 py-2.5 text-muted-foreground">{p.unite}</td>
                    <td className="px-4 py-2.5 font-mono text-xs text-muted-foreground">{p.emplacement || "—"}</td>
                    <td className={`px-4 py-2.5 text-right font-mono font-semibold ${rupture ? "text-destructive" : alerte ? "text-warning" : ""}`}>
                      {p.stock_actuel} {p.unite}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-muted-foreground">{fcfa(p.prix_achat)}</td>
                    <td className="px-4 py-2.5 text-right font-mono font-semibold">{fcfa(p.prix_vente)}</td>
                    <td className="px-4 py-2.5">
                      {rupture ? (
                        <Badge variant="outline" className="gap-1 border-destructive/30 bg-destructive/10 text-destructive text-xs">
                          <AlertTriangle className="h-3 w-3" /> Rupture
                        </Badge>
                      ) : alerte ? (
                        <Badge variant="outline" className="gap-1 border-warning/30 bg-warning/10 text-warning-foreground text-xs">
                          <AlertTriangle className="h-3 w-3" /> Alerte
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="border-success/30 bg-success/10 text-success text-xs">OK</Badge>
                      )}
                    </td>
                    {can("produits.edit") && (
                      <td className="px-4 py-2.5">
                        <Button variant="ghost" size="icon" className="cursor-pointer h-7 w-7" onClick={() => openEdit(p)}>
                          <Edit2 className="h-3.5 w-3.5" />
                        </Button>
                      </td>
                    )}
                  </tr>
                );
              })}
              {items.length === 0 && (
                <tr>
                  <td colSpan={10} className="px-4 py-10 text-center text-muted-foreground">
                    Aucun article trouvé.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── Dialog création / édition ──────────────────────────────────────── */}
      <Dialog open={dialog === "create" || dialog === "edit"} onOpenChange={(o) => !o && setDialog("none")}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{dialog === "create" ? "Nouvel article" : "Modifier l'article"}</DialogTitle>
            <DialogDescription>Renseignez les informations du produit.</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-4 py-2">
            <div className="col-span-2 space-y-1.5">
              <Label>Désignation *</Label>
              <Input value={form.nom} onChange={(e) => setForm((f) => ({ ...f, nom: e.target.value }))} placeholder="Nom du produit" autoFocus />
            </div>
            <div className="space-y-1.5">
              <Label>Catégorie *</Label>
              <Select value={form.categorie} onValueChange={(v) => setForm((f) => ({ ...f, categorie: v }))}>
                <SelectTrigger className="cursor-pointer"><SelectValue placeholder="Choisir…" /></SelectTrigger>
                <SelectContent>
                  {catOptions.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Unité</Label>
              <Select value={form.unite} onValueChange={(v) => setForm((f) => ({ ...f, unite: v }))}>
                <SelectTrigger className="cursor-pointer"><SelectValue /></SelectTrigger>
                <SelectContent>{UNITES.map((u) => <SelectItem key={u} value={u}>{u}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Prix d'achat (FCFA)</Label>
              <Input type="number" min={0} value={form.prix_achat} onChange={(e) => setForm((f) => ({ ...f, prix_achat: Number(e.target.value) }))} />
            </div>
            <div className="space-y-1.5">
              <Label>Prix de vente (FCFA) *</Label>
              <Input type="number" min={1} value={form.prix_vente} onChange={(e) => setForm((f) => ({ ...f, prix_vente: Number(e.target.value) }))} />
            </div>
            <div className="space-y-1.5">
              <Label>Stock minimum</Label>
              <Input type="number" min={0} value={form.stock_minimum} onChange={(e) => setForm((f) => ({ ...f, stock_minimum: Number(e.target.value) }))} />
            </div>
            <div className="space-y-1.5">
              <Label>Emplacement</Label>
              <Input value={form.emplacement} onChange={(e) => setForm((f) => ({ ...f, emplacement: e.target.value }))} placeholder="ex: A1-E2" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" className="cursor-pointer" onClick={() => setDialog("none")}>Annuler</Button>
            <Button className="cursor-pointer" onClick={save} disabled={createMut.isPending || updateMut.isPending}>
              {createMut.isPending || updateMut.isPending ? "Enregistrement…" : dialog === "create" ? "Créer l'article" : "Enregistrer"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Dialog import Excel ────────────────────────────────────────────── */}
      <Dialog open={dialog === "import"} onOpenChange={(o) => !o && setDialog("none")}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Upload className="h-5 w-5 text-primary" /> Aperçu de l'import
            </DialogTitle>
            <DialogDescription>
              {importPreview.length} ligne(s) détectée(s). Colonnes acceptées :{" "}
              <code className="text-xs">nom, categorie, unite, prix_vente, prix_achat, stock_minimum, emplacement</code>
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-56 overflow-auto rounded border border-border text-xs">
            <table className="w-full">
              <thead className="bg-muted/40 sticky top-0">
                <tr>{importPreview[0] && Object.keys(importPreview[0]).map((k) => (
                  <th key={k} className="px-2 py-1.5 text-left font-medium">{k}</th>
                ))}</tr>
              </thead>
              <tbody>
                {importPreview.slice(0, 8).map((row, i) => (
                  <tr key={i} className="border-t border-border">
                    {Object.values(row).map((v, j) => <td key={j} className="px-2 py-1">{String(v)}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="text-sm text-muted-foreground">
            <button className="cursor-pointer underline underline-offset-2 text-xs" onClick={downloadTemplate}>
              Télécharger le modèle Excel
            </button>
          </div>
          <DialogFooter>
            <Button variant="outline" className="cursor-pointer" onClick={() => { setDialog("none"); setImportPreview([]); }}>Annuler</Button>
            <Button className="cursor-pointer" onClick={confirmImport} disabled={createMut.isPending}>
              <Upload className="mr-2 h-4 w-4" />
              {createMut.isPending ? "Import en cours…" : `Importer ${importPreview.length} articles`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
