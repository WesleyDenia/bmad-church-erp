"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { useState } from "react";
import {
  BookOpen,
  Home,
  Landmark,
  LogOut,
  Menu,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  Shield,
  UserRound,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/operational/theme-toggle";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTrigger,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  getAccessibleAppAreaLinks,
  getAppPageTitle,
  getChurchRoleLabel,
  isPublicAppRoute,
} from "@/features/app-shell/navigation";
import { useSessionContext } from "@/hooks/use-session-context";

type AppShellProps = {
  children: ReactNode;
};

type SidebarNavigationProps = {
  collapsed?: boolean;
  inverted?: boolean;
  onNavigate?: () => void;
  pathname: string;
  roles: Parameters<typeof getAccessibleAppAreaLinks>[0];
};

const navigationIcons: Record<string, LucideIcon> = {
  "/treasury": Landmark,
  "/secretaria": BookOpen,
  "/leadership": Users,
  "/communications": MessageSquare,
  "/admin/users": Shield,
};

function SidebarNavigation({
  collapsed = false,
  inverted = false,
  onNavigate,
  pathname,
  roles,
}: SidebarNavigationProps) {
  const links = getAccessibleAppAreaLinks(roles);
  const inactiveClasses = inverted
    ? "text-[color:var(--color-sidebar-muted)] hover:bg-[color:var(--color-sidebar-active)] hover:text-[color:var(--color-sidebar-foreground)]"
    : "text-[color:var(--color-foreground)] hover:bg-[color:var(--color-surface-muted)]";
  const activeClasses = inverted
    ? "bg-[color:var(--color-sidebar-active)] text-[color:var(--color-sidebar-foreground)]"
    : "bg-[color:var(--color-accent)] text-[color:var(--color-on-accent)]";

  return (
    <nav aria-label="Areas do sistema" className="flex flex-1 flex-col gap-1.5">
      <Link
        href="/"
        onClick={onNavigate}
        aria-current={pathname === "/" ? "page" : undefined}
        title={collapsed ? "Inicio" : undefined}
        className={`flex min-h-11 items-center gap-3 rounded-[var(--radius-control)] px-3 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 ${inverted ? "focus-visible:outline-[color:var(--color-sidebar-foreground)]" : "focus-visible:outline-[color:var(--color-accent)]"} ${
          pathname === "/"
            ? activeClasses
            : inactiveClasses
        } ${collapsed ? "justify-center px-2" : ""}`}
      >
        <Home aria-hidden="true" className="size-5 shrink-0" strokeWidth={1.8} />
        <span className={collapsed ? "sr-only" : "truncate"}>Inicio</span>
      </Link>

      {links.map((link) => {
        const Icon = navigationIcons[link.href] ?? Home;
        const active = pathname === link.href || pathname.startsWith(`${link.href}/`);

        return (
          <Link
            key={link.href}
            href={link.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            title={collapsed ? link.label : undefined}
            className={`flex min-h-11 items-center gap-3 rounded-[var(--radius-control)] px-3 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 ${inverted ? "focus-visible:outline-[color:var(--color-sidebar-foreground)]" : "focus-visible:outline-[color:var(--color-accent)]"} ${
              active
                ? activeClasses
                : inactiveClasses
            } ${collapsed ? "justify-center px-2" : ""}`}
          >
            <Icon aria-hidden="true" className="size-5 shrink-0" strokeWidth={1.8} />
            <span className={collapsed ? "sr-only" : "truncate"}>{link.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

function AccountSummary({
  churchName,
  roleLabel,
  userName,
}: {
  churchName: string;
  roleLabel: string;
  userName: string;
}) {
  return (
    <div className="flex min-w-0 max-w-[calc(100%-4.5rem)] items-center gap-3 sm:max-w-72">
      <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[color:var(--color-surface-muted)] text-[color:var(--color-accent)]">
        <UserRound aria-hidden="true" className="size-5" strokeWidth={1.8} />
      </div>
      <div className="min-w-0 text-right">
        <p className="truncate text-sm font-semibold text-[color:var(--color-foreground)]">
          {userName}
        </p>
        <p className="truncate text-xs text-[color:var(--color-muted)]">
          {churchName} · {roleLabel}
        </p>
      </div>
    </div>
  );
}

export function AppShell({ children }: AppShellProps) {
  const pathname = usePathname() ?? "/";

  if (isPublicAppRoute(pathname)) {
    return <>{children}</>;
  }

  return <AuthenticatedAppShell pathname={pathname}>{children}</AuthenticatedAppShell>;
}

function AuthenticatedAppShell({
  children,
  pathname,
}: AppShellProps & {
  pathname: string;
}) {
  const session = useSessionContext();
  const [isDesktopMenuCollapsed, setIsDesktopMenuCollapsed] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  if (session.status === "loading") {
    return (
      <main className="grid min-h-screen place-items-center px-6" aria-busy="true">
        <p className="text-sm font-medium text-[color:var(--color-muted)]">
          Carregando seu espaco de trabalho...
        </p>
      </main>
    );
  }

  if (session.status !== "authenticated" || !session.context) {
    return (
      <main className="grid min-h-screen place-items-center px-6">
        <section className="max-w-md text-center">
          <h1 className="text-3xl font-semibold text-[color:var(--color-foreground)]">
            Nao foi possivel confirmar a sua sessao
          </h1>
          <p className="mt-4 text-base leading-7 text-[color:var(--color-muted)]">
            Entre novamente para continuar a trabalhar com seguranca.
          </p>
          <Button asChild className="mt-6">
            <Link href="/login">Ir para login</Link>
          </Button>
        </section>
      </main>
    );
  }

  const { church, role, roles, user } = session.context;
  const roleLabel = getChurchRoleLabel(role);
  const pageTitle = getAppPageTitle(pathname);

  return (
    <div className="flex min-h-screen bg-[color:var(--color-background)]">
      <aside
        className={`sticky top-0 hidden h-screen shrink-0 flex-col border-r border-[color:var(--color-sidebar-active)] bg-[color:var(--color-sidebar)] px-3 py-5 transition-[width] duration-200 lg:flex ${
          isDesktopMenuCollapsed ? "w-20" : "w-72"
        }`}
      >
        <div className={`mb-8 flex items-center ${isDesktopMenuCollapsed ? "justify-center" : "justify-between"}`}>
          <Link
            href="/"
            aria-label="Church ERP, ir para inicio"
            className={`flex size-11 items-center justify-center rounded-[var(--radius-control)] bg-[color:var(--color-brand-mark)] text-lg font-semibold text-[color:var(--color-brand-mark-foreground)] ${
              isDesktopMenuCollapsed ? "" : "mr-3"
            }`}
          >
            CE
          </Link>
          {!isDesktopMenuCollapsed ? (
            <span className="mr-auto truncate text-base font-semibold text-[color:var(--color-sidebar-foreground)]">
              Church ERP
            </span>
          ) : null}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label={isDesktopMenuCollapsed ? "Expandir menu" : "Recolher menu"}
            onClick={() => setIsDesktopMenuCollapsed((current) => !current)}
            className="size-9 px-0 text-[color:var(--color-sidebar-muted)] hover:bg-[color:var(--color-sidebar-active)] hover:text-[color:var(--color-sidebar-foreground)] focus-visible:ring-[color:var(--color-sidebar-foreground)]"
          >
            {isDesktopMenuCollapsed ? (
              <PanelLeftOpen aria-hidden="true" className="size-5" strokeWidth={1.8} />
            ) : (
              <PanelLeftClose aria-hidden="true" className="size-5" strokeWidth={1.8} />
            )}
          </Button>
        </div>

        <SidebarNavigation collapsed={isDesktopMenuCollapsed} inverted pathname={pathname} roles={roles} />
      </aside>

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 border-b border-[color:var(--color-border)] bg-[color:var(--color-surface)]/95 px-4 py-3 backdrop-blur sm:px-6 lg:px-10">
          <div className="flex w-full flex-wrap items-center justify-between gap-x-5 gap-y-3">
            <div className="flex min-w-0 items-center gap-3">
              <Dialog open={isMobileMenuOpen} onOpenChange={setIsMobileMenuOpen}>
                <DialogTrigger asChild>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    aria-label="Abrir menu"
                    className="size-10 px-0 lg:hidden"
                  >
                    <Menu aria-hidden="true" className="size-5" strokeWidth={1.8} />
                  </Button>
                </DialogTrigger>
                <DialogContent className="!left-0 !top-0 !h-dvh !w-[min(20rem,calc(100vw-2.5rem))] !max-w-none !translate-x-0 !translate-y-0 !rounded-none !border-y-0 !border-l-0 !border-[color:var(--color-sidebar-active)] !bg-[color:var(--color-sidebar)] !p-5 !text-[color:var(--color-sidebar-foreground)]">
                  <DialogTitle className="sr-only">Areas do sistema</DialogTitle>
                  <DialogDescription className="sr-only">
                    Selecione a area que pretende abrir.
                  </DialogDescription>
                  <div className="mb-8 flex items-center justify-between gap-3">
                    <Link
                      href="/"
                      onClick={() => setIsMobileMenuOpen(false)}
                      className="flex items-center gap-3 text-base font-semibold text-[color:var(--color-sidebar-foreground)]"
                    >
                      <span className="flex size-11 items-center justify-center rounded-[var(--radius-control)] bg-[color:var(--color-brand-mark)] text-lg font-semibold text-[color:var(--color-brand-mark-foreground)]">
                        CE
                      </span>
                      Church ERP
                    </Link>
                    <DialogClose asChild>
                      <Button type="button" variant="ghost" size="sm" aria-label="Fechar menu" className="size-10 px-0 text-[color:var(--color-sidebar-muted)] hover:bg-[color:var(--color-sidebar-active)] hover:text-[color:var(--color-sidebar-foreground)] focus-visible:ring-[color:var(--color-sidebar-foreground)]">
                        <X aria-hidden="true" className="size-5" strokeWidth={1.8} />
                      </Button>
                    </DialogClose>
                  </div>
                  <SidebarNavigation
                    inverted
                    onNavigate={() => setIsMobileMenuOpen(false)}
                    pathname={pathname}
                    roles={roles}
                  />
                </DialogContent>
              </Dialog>
              <p className="truncate text-xl font-semibold tracking-[-0.02em] text-[color:var(--color-foreground)] sm:text-2xl">
                {pageTitle}
              </p>
            </div>

            <div className="flex w-full items-center justify-between gap-3 border-t border-[color:var(--color-border)] pt-3 sm:ml-auto sm:w-auto sm:border-0 sm:pt-0">
              <AccountSummary churchName={church.name} roleLabel={roleLabel} userName={user.name} />
              <Button asChild variant="ghost" size="sm" className="shrink-0">
                <Link href="/logout">
                  <LogOut aria-hidden="true" className="size-4" strokeWidth={1.8} />
                  Sair
                </Link>
              </Button>
              <ThemeToggle />
            </div>
          </div>
        </header>

        <div className={`w-full px-4 sm:px-6 lg:px-10 ${pathname === "/treasury" ? "py-2" : "py-6 lg:py-8"}`}>{children}</div>
      </div>
    </div>
  );
}
