import React from "react";
import { Link, useLocation } from "wouter";
import { LayoutDashboard, Database, Link as LinkIcon, Layers } from "lucide-react";

export function AppLayout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();

  const navItems = [
    { href: "/", label: "Dashboard", icon: LayoutDashboard },
    { href: "/extracts", label: "Extracts", icon: Database },
    { href: "/connections", label: "Connections", icon: LinkIcon },
  ];

  return (
    <div className="flex min-h-[100dvh] w-full flex-col bg-background">
      <header className="sticky top-0 z-30 flex h-14 items-center gap-4 border-b bg-card px-6 shadow-sm">
        <div className="flex items-center gap-2 font-semibold text-primary">
          <Layers className="h-6 w-6" />
          <span>AmeriHealth DataForge</span>
        </div>
        <nav className="flex items-center gap-6 ml-6">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`text-sm font-medium transition-colors hover:text-primary ${
                location === item.href || (item.href !== "/" && location.startsWith(item.href))
                  ? "text-primary border-b-2 border-primary h-14 flex items-center"
                  : "text-muted-foreground"
              }`}
            >
              <div className="flex items-center gap-2">
                <item.icon className="h-4 w-4" />
                {item.label}
              </div>
            </Link>
          ))}
        </nav>
      </header>
      <main className="flex-1 flex flex-col">{children}</main>
    </div>
  );
}
