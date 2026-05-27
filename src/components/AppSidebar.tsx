import { Link, useRouterState } from "@tanstack/react-router";
import {
  LayoutDashboard,
  ScanBarcode,
  Package,
  Layers,
  Users,
  Receipt,
  Truck,
  ShoppingCart,
  Wallet,
  BarChart3,
  Settings,
  Wrench,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { useAuth } from "@/lib/auth-context";
import type { Permission } from "@/lib/permissions";

type Item = { title: string; url: string; icon: typeof LayoutDashboard; perm: Permission };

const groups: { label: string; items: Item[] }[] = [
  {
    label: "Pilotage",
    items: [
      { title: "Tableau de bord", url: "/dashboard", icon: LayoutDashboard, perm: "dashboard.view" },
      { title: "Rapports", url: "/rapports", icon: BarChart3, perm: "rapports.view" },
    ],
  },
  {
    label: "Ventes",
    items: [
      { title: "Caisse (POS)", url: "/caisse", icon: ScanBarcode, perm: "ventes.create" },
      { title: "Factures", url: "/factures", icon: Receipt, perm: "factures.view" },
      { title: "Clients", url: "/clients", icon: Users, perm: "clients.view" },
    ],
  },
  {
    label: "Stock & Achats",
    items: [
      { title: "Catalogue produits", url: "/produits", icon: Package, perm: "produits.view" },
      { title: "Stock & mouvements", url: "/stock", icon: Layers, perm: "stock.view" },
      { title: "Commandes achat", url: "/achats", icon: ShoppingCart, perm: "achats.view" },
      { title: "Fournisseurs", url: "/fournisseurs", icon: Truck, perm: "fournisseurs.view" },
    ],
  },
  {
    label: "Administration",
    items: [
      { title: "Trésorerie", url: "/tresorerie", icon: Wallet, perm: "tresorerie.view" },
      { title: "Paramètres", url: "/parametres", icon: Settings, perm: "parametres.view" },
    ],
  },
];

export function AppSidebar() {
  const { state } = useSidebar();
  const collapsed = state === "collapsed";
  const path = useRouterState({ select: (r) => r.location.pathname });
  const { can } = useAuth();

  return (
    <Sidebar collapsible="icon" className="border-r border-sidebar-border">
      <SidebarHeader className="border-b border-sidebar-border px-3 py-4">
        <Link to="/dashboard" className="flex items-center gap-2.5 text-sidebar-foreground">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground shadow-sm">
            <Wrench className="h-5 w-5" />
          </div>
          {!collapsed && (
            <div className="leading-tight">
              <div className="font-display text-[15px] font-bold">PGI Quincaillerie</div>
              <div className="text-[11px] uppercase tracking-wider text-sidebar-foreground/55">
                Édition agences
              </div>
            </div>
          )}
        </Link>
      </SidebarHeader>

      <SidebarContent className="px-1.5 pt-3">
        {groups.map((g) => {
          const visible = g.items.filter((it) => can(it.perm));
          if (visible.length === 0) return null;
          return (
            <SidebarGroup key={g.label}>
              {!collapsed && (
                <SidebarGroupLabel className="px-2 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-sidebar-foreground/50">
                  {g.label}
                </SidebarGroupLabel>
              )}
              <SidebarGroupContent>
                <SidebarMenu>
                  {visible.map((item) => {
                    const active = path === item.url;
                    return (
                      <SidebarMenuItem key={item.url}>
                        <SidebarMenuButton asChild isActive={active} tooltip={item.title}>
                          <Link
                            to={item.url}
                            className="group flex items-center gap-3 rounded-md px-2 py-2 text-[13.5px] font-medium text-sidebar-foreground/85 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground data-[active=true]:bg-sidebar-primary/15 data-[active=true]:text-sidebar-primary-foreground"
                            data-active={active}
                          >
                            <item.icon className="h-[18px] w-[18px] shrink-0" strokeWidth={1.75} />
                            {!collapsed && <span className="truncate">{item.title}</span>}
                            {!collapsed && active && (
                              <span className="ml-auto h-1.5 w-1.5 rounded-full bg-sidebar-primary" />
                            )}
                          </Link>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    );
                  })}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          );
        })}
      </SidebarContent>
    </Sidebar>
  );
}
