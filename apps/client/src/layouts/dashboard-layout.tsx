import { IconBuildingWarehouse, IconLogout } from "@tabler/icons-react";
import type { ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { ModeToggle } from "@/components/mode-toggle";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
	Breadcrumb,
	BreadcrumbItem,
	BreadcrumbList,
	BreadcrumbPage,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
	Sidebar,
	SidebarContent,
	SidebarFooter,
	SidebarGroup,
	SidebarGroupContent,
	SidebarGroupLabel,
	SidebarHeader,
	SidebarInset,
	SidebarMenu,
	SidebarMenuButton,
	SidebarMenuItem,
	SidebarProvider,
	SidebarRail,
	SidebarTrigger,
	useSidebar,
} from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useAuth } from "@/lib/auth-context";
import { LowStockBell } from "@/modules/alerts/components/low-stock-bell.js";
import { findNavItem, getVisibleNavItems, type NavItem } from "./nav-items";

function getInitials(fullName: string): string {
	return fullName
		.split(" ")
		.map((n) => n[0])
		.slice(0, 2)
		.join("")
		.toUpperCase();
}

/** Titles for pages that are not menu sections; sections use their menu title. */
const subPageTitles: Record<string, string> = {
	"/productos/nuevo": "Nuevo producto",
	"/clientes/nuevo": "Nuevo cliente",
	"/proveedores/nuevo": "Nuevo proveedor",
};

function NavGroup({
	label,
	items,
	activeUrl,
}: {
	label: string;
	items: NavItem[];
	activeUrl: string | undefined;
}) {
	const { setOpenMobile } = useSidebar();

	return (
		<SidebarGroup>
			<SidebarGroupLabel>{label}</SidebarGroupLabel>
			<SidebarGroupContent>
				<SidebarMenu>
					{items.map((item) => (
						<SidebarMenuItem key={item.url}>
							<SidebarMenuButton asChild isActive={item.url === activeUrl}>
								<Link to={item.url} onClick={() => setOpenMobile(false)}>
									<item.icon />
									<span>{item.title}</span>
								</Link>
							</SidebarMenuButton>
						</SidebarMenuItem>
					))}
				</SidebarMenu>
			</SidebarGroupContent>
		</SidebarGroup>
	);
}

function DashboardSidebar({ currentPath }: { currentPath: string }) {
	const { user, logout, can } = useAuth();
	const { setOpenMobile } = useSidebar();

	const items = getVisibleNavItems(can);
	const groups = [...new Set(items.map((item) => item.group))];
	const activeUrl = findNavItem(currentPath)?.url;

	return (
		<Sidebar>
			<SidebarHeader>
				<SidebarMenu>
					<SidebarMenuItem>
						<SidebarMenuButton size="lg" asChild>
							<Link to="/" onClick={() => setOpenMobile(false)}>
								<div className="flex items-center gap-2">
									<div className="flex size-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
										<IconBuildingWarehouse className="size-4" />
									</div>
									<div className="flex flex-col leading-none">
										<span className="font-semibold text-sm">A&amp;V</span>
										<span className="text-xs text-muted-foreground">
											Inventario y Facturación
										</span>
									</div>
								</div>
							</Link>
						</SidebarMenuButton>
					</SidebarMenuItem>
				</SidebarMenu>
			</SidebarHeader>
			<SidebarContent>
				{groups.map((group) => (
					<NavGroup
						key={group}
						label={group}
						items={items.filter((item) => item.group === group)}
						activeUrl={activeUrl}
					/>
				))}
			</SidebarContent>
			<SidebarFooter>
				<SidebarMenu>
					<SidebarMenuItem>
						<DropdownMenu>
							<DropdownMenuTrigger asChild>
								<SidebarMenuButton size="lg">
									<Avatar className="size-7">
										<AvatarFallback className="text-xs">
											{user ? getInitials(user.fullName) : "??"}
										</AvatarFallback>
									</Avatar>
									<div className="flex flex-col leading-none">
										<span className="text-sm font-medium">
											{user?.fullName ?? "Cargando..."}
										</span>
										<span className="text-xs text-muted-foreground">
											{user?.role.name ?? ""}
										</span>
									</div>
								</SidebarMenuButton>
							</DropdownMenuTrigger>
							<DropdownMenuContent
								side="top"
								className="w-[--radix-popper-anchor-width]"
							>
								<DropdownMenuItem onClick={logout} className="cursor-pointer">
									<IconLogout data-icon="inline-start" />
									Cerrar sesión
								</DropdownMenuItem>
							</DropdownMenuContent>
						</DropdownMenu>
					</SidebarMenuItem>
				</SidebarMenu>
			</SidebarFooter>
			<SidebarRail />
		</Sidebar>
	);
}

export function DashboardLayout({ children }: { children: ReactNode }) {
	const location = useLocation();
	const currentPath = location.pathname;
	const { logout } = useAuth();
	const pageTitle =
		subPageTitles[currentPath] ??
		findNavItem(currentPath)?.title ??
		"A&V Comercial";

	return (
		<TooltipProvider>
			<SidebarProvider className="h-svh min-h-0 overflow-hidden">
				<DashboardSidebar currentPath={currentPath} />
				<SidebarInset className="min-h-0 overflow-hidden">
					<header className="sticky top-0 z-10 flex h-12 shrink-0 items-center gap-2 border-b bg-background px-4">
						<SidebarTrigger className="-ml-1" />
						<Breadcrumb>
							<BreadcrumbList>
								<BreadcrumbItem>
									<BreadcrumbPage>{pageTitle}</BreadcrumbPage>
								</BreadcrumbItem>
							</BreadcrumbList>
						</Breadcrumb>
						<div className="ml-auto">
							<ModeToggle />
						</div>
						<LowStockBell />
						<Button
							variant="ghost"
							size="sm"
							type="button"
							aria-label="Cerrar sesión"
							onClick={logout}
						>
							<IconLogout data-icon="inline-start" />
							<span className="hidden sm:inline">Cerrar sesión</span>
						</Button>
					</header>
					<main className="min-h-0 flex-1 overflow-auto p-4 lg:p-6">
						{children}
					</main>
				</SidebarInset>
			</SidebarProvider>
		</TooltipProvider>
	);
}
