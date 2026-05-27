import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/AppSidebar";
import { AppHeader } from "@/components/AppHeader";
import { useAuth } from "@/lib/auth-context";
import { TvaProvider } from "@/lib/tva-context";

// Page d'accueil par rôle quand /dashboard n'est pas accessible
const ROLE_HOME: Record<string, string> = {
  vendeur:    "/caisse",
  magasinier: "/stock",
  livreur:    "/factures",
};

export const Route = createFileRoute("/_app")({
  component: AppLayout,
});

function AppLayout() {
  const { user, can } = useAuth();

  if (!user) return null;

  return (
    // TvaProvider ici : l'utilisateur est authentifié → la requête /parametres/tva/ réussira
    <TvaProvider>
      <SidebarProvider defaultOpen>
        <div className="flex min-h-screen w-full bg-background">
          <AppSidebar />
          <SidebarInset className="flex min-w-0 flex-1 flex-col">
            <AppHeader />
            <main className="flex-1 px-4 py-5 md:px-6 lg:px-8">
              <Outlet />
            </main>
          </SidebarInset>
        </div>
      </SidebarProvider>
    </TvaProvider>
  );
}
