import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  Save, ShieldCheck, UserPlus, Pencil, Users, Settings,
  Percent, Building2, Trash2, PowerOff, Power, PlusCircle,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { PermissionGate } from "@/components/PermissionGate";
import { ALL_PERMISSIONS, DEFAULT_ROLE_MATRIX, ROLE_LABELS, type Permission } from "@/lib/permissions";
import type { Role } from "@/lib/types";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
  DialogFooter, DialogDescription,
} from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel,
  AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { toast } from "sonner";
import {
  useUtilisateurs, useCreateUtilisateur, useUpdateUtilisateur,
  useDeleteUtilisateur, useToggleUtilisateur,
  useAgences, useCreateAgence, useToggleAgence,
  useParametres, useSaveParametres,
} from "@/hooks/useApi";
import { useTvaGlobal } from "@/lib/tva-context";

export const Route = createFileRoute("/_app/parametres")({
  component: () => <PermissionGate perm="parametres.view"><Parametres /></PermissionGate>,
});

const ROLES: Role[] = ["administrateur", "responsable", "vendeur", "magasinier", "livreur"];

function Parametres() {
  const { matrix, setMatrix, can, user } = useAuth();
  const editable = can("parametres.edit");
  const isAdmin  = user?.role === "administrateur";
  const { reload: reloadTva } = useTvaGlobal();

  // Permissions matrix
  const [draft, setDraft] = useState(matrix);
  const groups = Array.from(new Set(ALL_PERMISSIONS.map((p) => p.group)));
  const toggle = (role: Role, perm: Permission) => {
    if (!editable || role === "administrateur") return;
    setDraft((prev) => {
      const has = prev[role].includes(perm);
      return { ...prev, [role]: has ? prev[role].filter((p) => p !== perm) : [...prev[role], perm] };
    });
  };
  const saveMatrix = () => {
    setMatrix(draft);
    toast.success("Permissions enregistrées.");
  };

  // Paramètres globaux
  const { data: parametres } = useParametres();
  const saveParam = useSaveParametres();
  const [tva,        setTva]        = useState("19.25");
  const [nomSociete, setNomSociete] = useState("");
  const [telephone,  setTelephone]  = useState("");
  const [adresse,    setAdresse]    = useState("");

  useEffect(() => {
    if (parametres) {
      setTva(String(parametres.tva ?? 19.25));
      setNomSociete(parametres.nom_societe ?? "");
      setTelephone(parametres.telephone  ?? "");
      setAdresse(parametres.adresse    ?? "");
    }
  }, [parametres]);

  const saveConfig = async () => {
    const val = parseFloat(tva);
    if (isNaN(val) || val < 0 || val > 100) { toast.error("TVA invalide (0-100)."); return; }
    try {
      await saveParam.mutateAsync({ tva: val, nom_societe: nomSociete, telephone, adresse });
      // Invalider + refetch immédiat du contexte TVA global
      reloadTva();
      toast.success(`TVA mise à jour à ${val}% — appliquée immédiatement sur la caisse et les factures.`);
    } catch { toast.error("Erreur de sauvegarde."); }
  };

  // Utilisateurs
  const { data: utilisateurs = [], isLoading: loadUsers, refetch: refetchUsers } = useUtilisateurs();
  const { data: agences = [] } = useAgences();
  const createUser  = useCreateUtilisateur();
  const updateUser  = useUpdateUtilisateur();
  const deleteUser  = useDeleteUtilisateur();
  const toggleUser  = useToggleUtilisateur();

  const [userDialog, setUserDialog]   = useState<"none" | "create" | "edit">("none");
  const [editingUser, setEditingUser]  = useState<any>(null);
  const [userForm,    setUserForm]     = useState({ nom: "", login: "", role: "vendeur" as Role, agence: "", password: "" });
  const [confirmDel,  setConfirmDel]   = useState<any>(null);

  const openCreateUser = () => {
    setUserForm({ nom: "", login: "", role: "vendeur", agence: agences[0]?.id ?? "", password: "" });
    setEditingUser(null);
    setUserDialog("create");
  };
  const openEditUser = (u: any) => {
    setUserForm({ nom: u.nom, login: u.login, role: u.role, agence: u.agence ?? agences[0]?.id ?? "", password: "" });
    setEditingUser(u);
    setUserDialog("edit");
  };
  const saveUser = async () => {
    if (!userForm.nom.trim())   { toast.error("Nom obligatoire."); return; }
    if (!userForm.login.trim()) { toast.error("Login obligatoire."); return; }
    if (userDialog === "create" && !userForm.password) { toast.error("Mot de passe obligatoire."); return; }
    try {
      if (userDialog === "create") {
        await createUser.mutateAsync({ ...userForm } as any);
        toast.success(`Compte "${userForm.login}" créé.`);
      } else if (editingUser) {
        const payload: any = { id: editingUser.id, nom: userForm.nom, role: userForm.role, agence: userForm.agence };
        if (userForm.password) payload.password = userForm.password;
        await updateUser.mutateAsync(payload);
        toast.success("Compte mis à jour.");
      }
      setUserDialog("none");
    } catch (e: any) { toast.error(e.message ?? "Erreur."); }
  };
  const handleToggleUser = async (u: any) => {
    try {
      await toggleUser.mutateAsync(u.id);
      toast.success(`Compte ${u.actif ? "désactivé" : "activé"}.`);
    } catch (e: any) { toast.error(e.message ?? "Erreur."); }
  };
  const handleDeleteUser = async () => {
    if (!confirmDel) return;
    try {
      await deleteUser.mutateAsync(confirmDel.id);
      toast.success(`Compte "${confirmDel.login}" supprimé.`);
      setConfirmDel(null);
    } catch (e: any) { toast.error(e.message ?? "Erreur."); }
  };

  // Agences
  const createAgence = useCreateAgence();
  const toggleAgence = useToggleAgence();
  const [agenceDialog, setAgenceDialog] = useState(false);
  const [agenceForm, setAgenceForm]     = useState({ code: "", nom: "", ville: "", telephone: "", adresse: "" });

  const saveAgence = async () => {
    if (!agenceForm.code.trim()) { toast.error("Code obligatoire."); return; }
    if (!agenceForm.nom.trim())  { toast.error("Nom obligatoire.");  return; }
    if (!agenceForm.ville.trim()){ toast.error("Ville obligatoire."); return; }
    try {
      await createAgence.mutateAsync(agenceForm);
      toast.success(`Agence "${agenceForm.nom}" créée.`);
      setAgenceDialog(false);
      setAgenceForm({ code: "", nom: "", ville: "", telephone: "", adresse: "" });
    } catch (e: any) { toast.error(e.message ?? "Erreur."); }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight flex items-center gap-2">
          <Settings className="h-6 w-6 text-primary" /> Paramètres
        </h1>
        <p className="text-sm text-muted-foreground">Administration du système</p>
      </div>

      <Tabs defaultValue="users">
        <TabsList className="flex-wrap">
          <TabsTrigger value="users"       className="cursor-pointer gap-1.5"><Users       className="h-4 w-4" />Utilisateurs</TabsTrigger>
          <TabsTrigger value="agences"     className="cursor-pointer gap-1.5"><Building2   className="h-4 w-4" />Agences</TabsTrigger>
          <TabsTrigger value="permissions" className="cursor-pointer gap-1.5"><ShieldCheck className="h-4 w-4" />Permissions</TabsTrigger>
          <TabsTrigger value="config"      className="cursor-pointer gap-1.5"><Percent     className="h-4 w-4" />Configuration</TabsTrigger>
        </TabsList>

        {/* ── Onglet Utilisateurs ──────────────────────────────────────────── */}
        <TabsContent value="users" className="space-y-4 pt-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">{utilisateurs.length} compte(s) enregistré(s)</p>
            {can("users.manage") && (
              <Button size="sm" className="cursor-pointer gap-1.5" onClick={openCreateUser}>
                <UserPlus className="h-4 w-4" /> Nouveau compte
              </Button>
            )}
          </div>

          {loadUsers ? (
            <div className="flex h-32 items-center justify-center text-muted-foreground animate-pulse">Chargement…</div>
          ) : (
            <div className="surface-card overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/30 text-left text-[11.5px] font-semibold uppercase tracking-wider text-muted-foreground">
                    <th className="px-4 py-2.5">Nom</th>
                    <th className="px-4 py-2.5">Login</th>
                    <th className="px-4 py-2.5">Rôle</th>
                    <th className="px-4 py-2.5">Agence</th>
                    <th className="px-4 py-2.5">Statut</th>
                    {can("users.manage") && <th className="px-4 py-2.5 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {utilisateurs.map((u: any) => (
                    <tr key={u.id} className={`hover:bg-muted/30 ${!u.actif ? "opacity-50" : ""}`}>
                      <td className="px-4 py-2.5 font-medium">{u.nom}</td>
                      <td className="px-4 py-2.5 font-mono text-xs text-muted-foreground">{u.login}</td>
                      <td className="px-4 py-2.5">
                        <Badge variant="outline" className="text-xs">{ROLE_LABELS[u.role as Role] ?? u.role}</Badge>
                      </td>
                      <td className="px-4 py-2.5 text-muted-foreground text-xs">{u.agence_nom ?? "—"}</td>
                      <td className="px-4 py-2.5">
                        <Badge variant="outline" className={u.actif
                          ? "border-success/30 bg-success/10 text-success text-xs"
                          : "border-destructive/30 bg-destructive/10 text-destructive text-xs"}>
                          {u.actif ? "Actif" : "Inactif"}
                        </Badge>
                      </td>
                      {can("users.manage") && (
                        <td className="px-4 py-2.5">
                          <div className="flex items-center justify-end gap-1">
                            <Button variant="ghost" size="icon" className="cursor-pointer h-7 w-7" onClick={() => openEditUser(u)} title="Modifier">
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              variant="ghost" size="icon"
                              className={`cursor-pointer h-7 w-7 ${u.actif ? "text-amber-500 hover:text-amber-600" : "text-success hover:text-success"}`}
                              onClick={() => handleToggleUser(u)}
                              title={u.actif ? "Désactiver" : "Activer"}
                              disabled={toggleUser.isPending}
                            >
                              {u.actif ? <PowerOff className="h-3.5 w-3.5" /> : <Power className="h-3.5 w-3.5" />}
                            </Button>
                            {isAdmin && (
                              <Button
                                variant="ghost" size="icon"
                                className="cursor-pointer h-7 w-7 text-destructive hover:text-destructive"
                                onClick={() => setConfirmDel(u)}
                                title="Supprimer"
                                disabled={deleteUser.isPending}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                  {utilisateurs.length === 0 && (
                    <tr><td colSpan={6} className="py-8 text-center text-muted-foreground">Aucun utilisateur.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </TabsContent>

        {/* ── Onglet Agences ───────────────────────────────────────────────── */}
        <TabsContent value="agences" className="space-y-4 pt-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">{agences.length} agence(s)</p>
            {isAdmin && (
              <Button size="sm" className="cursor-pointer gap-1.5" onClick={() => setAgenceDialog(true)}>
                <PlusCircle className="h-4 w-4" /> Nouvelle agence
              </Button>
            )}
          </div>

          <div className="surface-card overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/30 text-left text-[11.5px] font-semibold uppercase tracking-wider text-muted-foreground">
                  <th className="px-4 py-2.5">Code</th>
                  <th className="px-4 py-2.5">Nom</th>
                  <th className="px-4 py-2.5">Ville</th>
                  <th className="px-4 py-2.5">Téléphone</th>
                  <th className="px-4 py-2.5">Statut</th>
                  {isAdmin && <th className="px-4 py-2.5 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {agences.map((a: any) => (
                  <tr key={a.id} className={`hover:bg-muted/30 ${!a.actif ? "opacity-50" : ""}`}>
                    <td className="px-4 py-2.5 font-mono font-semibold text-xs">{a.code}</td>
                    <td className="px-4 py-2.5 font-medium">{a.nom}</td>
                    <td className="px-4 py-2.5 text-muted-foreground">{a.ville}</td>
                    <td className="px-4 py-2.5 text-muted-foreground text-xs">{a.telephone || "—"}</td>
                    <td className="px-4 py-2.5">
                      <Badge variant="outline" className={a.actif
                        ? "border-success/30 bg-success/10 text-success text-xs"
                        : "border-destructive/30 bg-destructive/10 text-destructive text-xs"}>
                        {a.actif ? "Active" : "Inactive"}
                      </Badge>
                    </td>
                    {isAdmin && (
                      <td className="px-4 py-2.5">
                        <div className="flex justify-end">
                          <Button
                            variant="ghost" size="sm"
                            className={`cursor-pointer h-7 text-xs ${a.actif ? "text-amber-500" : "text-success"}`}
                            onClick={async () => {
                              try {
                                await toggleAgence.mutateAsync(a.id);
                                toast.success(`Agence ${a.actif ? "désactivée" : "activée"}.`);
                              } catch (e: any) { toast.error(e.message ?? "Erreur."); }
                            }}
                            disabled={toggleAgence.isPending}
                          >
                            {a.actif ? "Désactiver" : "Activer"}
                          </Button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
                {agences.length === 0 && (
                  <tr><td colSpan={6} className="py-8 text-center text-muted-foreground">Aucune agence.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </TabsContent>

        {/* ── Onglet Permissions ───────────────────────────────────────────── */}
        <TabsContent value="permissions" className="pt-4">
          <div className="surface-card overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border p-4">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-primary" />
                <h3 className="font-display text-sm font-semibold uppercase tracking-wider">Matrice rôles × permissions</h3>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" className="cursor-pointer" onClick={() => { setDraft(DEFAULT_ROLE_MATRIX); toast.message("Défauts restaurés."); }} disabled={!editable}>
                  Restaurer défauts
                </Button>
                <Button size="sm" className="cursor-pointer" onClick={saveMatrix} disabled={!editable}>
                  <Save className="mr-2 h-4 w-4" /> Enregistrer
                </Button>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/40 text-left text-xs uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="sticky left-0 bg-muted/40 px-4 py-3 min-w-[200px]">Permission</th>
                    {ROLES.map((r) => (
                      <th key={r} className="px-3 py-3 text-center min-w-[120px]">
                        <div className="font-semibold text-foreground">{ROLE_LABELS[r]}</div>
                        <Badge variant="outline" className="mt-1 font-mono text-[10px] font-normal">
                          {draft[r]?.length ?? 0} / {ALL_PERMISSIONS.length}
                        </Badge>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {groups.map((g) => (
                    <>
                      <tr key={g} className="bg-muted/20">
                        <td colSpan={6} className="px-4 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{g}</td>
                      </tr>
                      {ALL_PERMISSIONS.filter((p) => p.group === g).map((p) => (
                        <tr key={p.key} className="border-t border-border hover:bg-muted/20">
                          <td className="sticky left-0 bg-surface px-4 py-2.5">
                            <div className="font-medium">{p.label}</div>
                            <div className="font-mono text-[11px] text-muted-foreground">{p.key}</div>
                          </td>
                          {ROLES.map((r) => (
                            <td key={r} className="px-3 py-2.5 text-center">
                              <Checkbox
                                checked={draft[r]?.includes(p.key) ?? false}
                                disabled={!editable || r === "administrateur"}
                                onCheckedChange={() => toggle(r, p.key)}
                                className="cursor-pointer"
                              />
                            </td>
                          ))}
                        </tr>
                      ))}
                    </>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </TabsContent>

        {/* ── Onglet Configuration ─────────────────────────────────────────── */}
        <TabsContent value="config" className="space-y-4 pt-4">
          <div className="surface-card p-5 space-y-5">
            <div className="flex items-center gap-2">
              <Settings className="h-5 w-5 text-primary" />
              <h3 className="font-display text-base font-semibold">Paramètres généraux</h3>
            </div>
            <p className="text-sm text-muted-foreground">
              Ces paramètres sont appliqués automatiquement sur l'ensemble du logiciel (caisse, achats, factures…).
            </p>

            <div className="grid gap-5 sm:grid-cols-2">
              {/* TVA */}
              <div className="space-y-1.5">
                <Label className="flex items-center gap-1.5"><Percent className="h-3.5 w-3.5 text-primary" /> Taux de TVA (%)</Label>
                <Input
                  type="number" min={0} max={100} step={0.01}
                  value={tva}
                  onChange={(e) => setTva(e.target.value)}
                  disabled={!editable}
                  className="font-mono text-lg font-bold"
                  placeholder="19.25"
                />
                <p className="text-xs text-muted-foreground">Taux Cameroun : 19,25% · Applicable à toutes les factures.</p>
              </div>

              {/* Nom société */}
              <div className="space-y-1.5">
                <Label>Nom de la société</Label>
                <Input value={nomSociete} onChange={(e) => setNomSociete(e.target.value)} disabled={!editable} placeholder="Quincaillerie XYZ" />
              </div>

              {/* Téléphone */}
              <div className="space-y-1.5">
                <Label>Téléphone principal</Label>
                <Input value={telephone} onChange={(e) => setTelephone(e.target.value)} disabled={!editable} placeholder="+237 6XX XXX XXX" />
              </div>

              {/* Adresse */}
              <div className="space-y-1.5">
                <Label>Adresse</Label>
                <Input value={adresse} onChange={(e) => setAdresse(e.target.value)} disabled={!editable} placeholder="Douala, Cameroun" />
              </div>
            </div>

            <div className="flex justify-end">
              <Button className="cursor-pointer" onClick={saveConfig} disabled={!editable || saveParam.isPending}>
                <Save className="mr-2 h-4 w-4" />
                {saveParam.isPending ? "Sauvegarde…" : "Enregistrer la configuration"}
              </Button>
            </div>
          </div>
        </TabsContent>
      </Tabs>

      {/* Dialog créer / modifier utilisateur */}
      <Dialog open={userDialog !== "none"} onOpenChange={(o) => !o && setUserDialog("none")}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{userDialog === "create" ? "Nouveau compte utilisateur" : "Modifier le compte"}</DialogTitle>
            <DialogDescription>Renseignez les informations du compte.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>Nom complet *</Label>
              <Input value={userForm.nom} onChange={(e) => setUserForm((f) => ({ ...f, nom: e.target.value }))} placeholder="Prénom Nom" autoFocus />
            </div>
            <div className="space-y-1.5">
              <Label>Login *</Label>
              <Input
                value={userForm.login}
                onChange={(e) => setUserForm((f) => ({ ...f, login: e.target.value.toLowerCase().replace(/\s/g, "") }))}
                placeholder="identifiant"
                disabled={userDialog === "edit"}
              />
            </div>
            <div className="space-y-1.5">
              <Label>{userDialog === "create" ? "Mot de passe *" : "Nouveau mot de passe (vide = inchangé)"}</Label>
              <Input type="password" value={userForm.password} onChange={(e) => setUserForm((f) => ({ ...f, password: e.target.value }))} placeholder="••••••••" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Rôle</Label>
                <Select value={userForm.role} onValueChange={(v) => setUserForm((f) => ({ ...f, role: v as Role }))}>
                  <SelectTrigger className="cursor-pointer"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {ROLES.map((r) => <SelectItem key={r} value={r}>{ROLE_LABELS[r]}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Agence</Label>
                <Select value={userForm.agence} onValueChange={(v) => setUserForm((f) => ({ ...f, agence: v }))}>
                  <SelectTrigger className="cursor-pointer"><SelectValue placeholder="Choisir…" /></SelectTrigger>
                  <SelectContent>
                    {agences.map((a: any) => <SelectItem key={a.id} value={a.id}>{a.nom}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" className="cursor-pointer" onClick={() => setUserDialog("none")}>Annuler</Button>
            <Button className="cursor-pointer" onClick={saveUser} disabled={createUser.isPending || updateUser.isPending}>
              {createUser.isPending || updateUser.isPending ? "Enregistrement…" : userDialog === "create" ? "Créer le compte" : "Enregistrer"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog créer agence */}
      <Dialog open={agenceDialog} onOpenChange={setAgenceDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Nouvelle agence</DialogTitle>
            <DialogDescription>Créer un nouveau point de vente / dépôt.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Code *</Label>
                <Input value={agenceForm.code} onChange={(e) => setAgenceForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))} placeholder="AG-001" />
              </div>
              <div className="space-y-1.5">
                <Label>Ville *</Label>
                <Input value={agenceForm.ville} onChange={(e) => setAgenceForm((f) => ({ ...f, ville: e.target.value }))} placeholder="Douala" />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Nom *</Label>
              <Input value={agenceForm.nom} onChange={(e) => setAgenceForm((f) => ({ ...f, nom: e.target.value }))} placeholder="Agence principale" autoFocus />
            </div>
            <div className="space-y-1.5">
              <Label>Téléphone</Label>
              <Input value={agenceForm.telephone} onChange={(e) => setAgenceForm((f) => ({ ...f, telephone: e.target.value }))} placeholder="+237 6XX XXX XXX" />
            </div>
            <div className="space-y-1.5">
              <Label>Adresse</Label>
              <Input value={agenceForm.adresse} onChange={(e) => setAgenceForm((f) => ({ ...f, adresse: e.target.value }))} placeholder="Rue, Quartier" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" className="cursor-pointer" onClick={() => setAgenceDialog(false)}>Annuler</Button>
            <Button className="cursor-pointer" onClick={saveAgence} disabled={createAgence.isPending}>
              {createAgence.isPending ? "Création…" : "Créer l'agence"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirmation suppression utilisateur */}
      <AlertDialog open={!!confirmDel} onOpenChange={(o) => !o && setConfirmDel(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Supprimer ce compte ?</AlertDialogTitle>
            <AlertDialogDescription>
              Le compte <strong>{confirmDel?.login}</strong> ({confirmDel?.nom}) sera désactivé et ne pourra plus se connecter.
              Ses données historiques seront conservées.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="cursor-pointer">Annuler</AlertDialogCancel>
            <AlertDialogAction className="cursor-pointer bg-destructive hover:bg-destructive/90" onClick={handleDeleteUser}>
              Supprimer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
