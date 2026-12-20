'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  LogOut,
  Mic,
  Image,
  Film,
  Palette,
  Code2,
  Terminal,
  Plug,
  Languages,
  Volume2,
  Video,
  Clapperboard,
  ListTodo,
  Settings,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { cn } from '@/lib/utils/cn';
import { useEffect, useState } from 'react';
import { PRODUCT } from '@/lib/brand';
import type { CreditPools } from '@/config/pricing';

// Server-side credit balance (GET /api/credits). The sidebar previously
// read a browser-localStorage ledger that drifted from the real server
// balance; it now shows the same numbers the API enforces, and a dash
// when the balance cannot be loaded — never an invented figure.
interface ServerBalance {
  planId: string;
  planName: string;
  period: string;
  allowance: CreditPools;
  used: CreditPools;
  remaining: CreditPools;
}

interface SidebarProps {
  className?: string;
  onItemClick?: () => void;
}

interface NavItem {
  name: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface NavSection {
  title: string;
  items: NavItem[];
}

// Zreela navigation — focused for storytellers (PRD §7).
// Modules that do not serve story production were removed entirely on
// the owner's instruction (2026-12-11); this navigation is the product.
const SECTIONS: NavSection[] = [
  {
    title: 'STUDIO',
    items: [
      { name: 'Dashboard', href: '/overview', icon: LayoutDashboard },
      { name: 'Story Studio', href: '/story', icon: Clapperboard },
      { name: 'Long-Form Drama', href: '/longform', icon: Clapperboard },
      { name: 'Story Flow', href: '/workflow', icon: Film },
      { name: 'Projects', href: '/projects', icon: ListTodo },
    ],
  },
  {
    title: 'CREATE',
    items: [
      { name: 'Image', href: '/image', icon: Image },
      { name: 'Voice', href: '/voice', icon: Volume2 },
      { name: 'Voice Cloning', href: '/voice-cloning', icon: Mic },
      { name: 'Short Clips', href: '/short-clips', icon: Video },
      { name: 'Motion', href: '/motion', icon: Film },
      { name: 'Translation', href: '/translation', icon: Languages },
      { name: 'Design', href: '/design', icon: Palette },
    ],
  },
  {
    title: 'DEVELOPER',
    items: [
      { name: 'Developer', href: '/developer', icon: Code2 },
      { name: 'API Sandbox', href: '/developer/sandbox', icon: Terminal },
      { name: 'Integrations', href: '/integrations', icon: Plug },
    ],
  },
  {
    title: 'SYSTEM',
    items: [
      { name: 'Settings', href: '/settings', icon: Settings },
    ],
  },
];

export function Sidebar({ className, onItemClick }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [isCollapsed, setIsCollapsed] = useState(false);
  // undefined = loading, null = unavailable, object = server balance
  const [balance, setBalance] = useState<ServerBalance | null | undefined>(undefined);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/credits')
      .then(async (res) => {
        const json = await res.json().catch(() => null);
        if (cancelled) return;
        setBalance(res.ok && json?.success && json.data ? (json.data as ServerBalance) : null);
      })
      .catch(() => {
        if (!cancelled) setBalance(null);
      });
    return () => {
      cancelled = true;
    };
  }, [pathname]);

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch (err) {
      // ignore
    }
    router.push('/login');
    router.refresh();
  };

  return (
    <aside
      className={cn(
        isCollapsed ? 'w-16' : 'w-64',
        'h-screen bg-surface border-r border-border-custom flex flex-col justify-between select-none shrink-0 transition-all duration-300 overflow-y-auto relative z-30',
        className
      )}
    >
      {/* Top Brand Logo & Collapse Header */}
      <div className={cn("p-6 border-b border-border-custom flex items-center justify-between gap-2", isCollapsed ? "justify-center" : "")}>
        <div className="flex items-center gap-3 overflow-hidden">
          <img src="/brand/zreela-icon.png" alt="Zreela" className="w-8 h-8 rounded-md shrink-0" />
          {!isCollapsed && (
            <span className="font-display text-xs font-bold tracking-wider text-text-primary uppercase truncate font-mono">
              {PRODUCT.nameUpper}
            </span>
          )}
        </div>
        {!isCollapsed && (
          <button
            onClick={() => setIsCollapsed(true)}
            className="hidden lg:block p-1 text-text-muted hover:text-text-primary hover:bg-background/50 rounded transition-colors cursor-pointer"
            title="Collapse Sidebar"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
        )}
      </div>

      {isCollapsed && (
        <div className="p-4 border-b border-border-custom flex justify-center">
          <button
            onClick={() => setIsCollapsed(false)}
            className="p-2 text-text-muted hover:text-text-primary hover:bg-background/50 rounded transition-colors cursor-pointer"
            title="Expand Sidebar"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Navigation Links */}
      <nav className="flex-1 py-6 px-4 space-y-8 overflow-x-hidden">
        {SECTIONS.map((section) => (
          <div key={section.title} className="space-y-2">
            {!isCollapsed && (
              <span className="text-[10px] font-semibold text-text-muted font-mono tracking-widest px-3 block">
                {section.title}
              </span>
            )}
            <ul className="space-y-1">
              {section.items.map((item) => {
                const isActive = pathname === item.href || pathname?.startsWith(item.href + '/');
                const Icon = item.icon;

                return (
                  <li key={item.name}>
                    <Link
                      href={item.href}
                      onClick={onItemClick}
                      className={cn(
                        'flex items-center gap-3 px-3 py-2.5 rounded-badge text-sm font-sans font-medium transition-all duration-150 relative group',
                        isActive
                          ? 'text-text-primary bg-background border-l-2 border-accent pl-2.5'
                          : 'text-text-muted hover:text-text-primary hover:bg-background/40 hover:translate-x-1 duration-200'
                      )}
                    >
                      <Icon className={cn('w-4 h-4 shrink-0 transition-transform group-hover:scale-110 duration-200', isActive ? 'text-accent' : '')} />
                      {!isCollapsed && <span>{item.name}</span>}
                      {isCollapsed && (
                        <div className="absolute left-16 bg-surface border border-border-custom px-2 py-1 rounded-sm text-[10px] font-mono text-text-primary opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-50 whitespace-nowrap shadow-md">
                          {item.name}
                        </div>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Bottom Area - live credit balance & Profile */}
      <div className="p-4 border-t border-border-custom space-y-4 bg-background/20 overflow-x-hidden">
        {!isCollapsed && (
          <Link href="/settings" className="block p-3 bg-background border border-border-custom rounded-card space-y-2 hover:border-accent/50 transition-colors">
            {balance === undefined ? (
              <div className="text-[10px] font-mono font-medium text-text-muted uppercase">
                Loading credits…
              </div>
            ) : balance === null ? (
              <div className="flex justify-between text-[10px] font-mono font-medium text-text-muted uppercase">
                <span>Credits</span>
                <span>—</span>
              </div>
            ) : (
              <>
                <div className="flex justify-between text-[10px] font-mono font-medium text-text-muted uppercase">
                  <span>{balance.planName} plan</span>
                  <span className="text-accent">{balance.remaining.renders} renders left</span>
                </div>
                <div className="space-y-1.5">
                  <div className="flex justify-between text-[10px] font-mono text-text-muted">
                    <span>Text</span><span>{balance.remaining.text.toLocaleString()}</span>
                  </div>
                  <div className="w-full h-1 bg-border-custom rounded-full overflow-hidden">
                    <div className="h-full bg-accent" style={{ width: `${balance.allowance.text > 0 ? Math.min(100, (balance.remaining.text / balance.allowance.text) * 100) : 0}%` }} />
                  </div>
                  <div className="flex justify-between text-[10px] font-mono text-text-muted">
                    <span>Images</span><span>{balance.remaining.images}</span>
                  </div>
                  <div className="w-full h-1 bg-border-custom rounded-full overflow-hidden">
                    <div className="h-full bg-accent" style={{ width: `${balance.allowance.images > 0 ? Math.min(100, (balance.remaining.images / balance.allowance.images) * 100) : 0}%` }} />
                  </div>
                </div>
              </>
            )}
          </Link>
        )}

        {/* User Card */}
        <div className={cn("flex items-center justify-between p-2 rounded-card hover:bg-background/40 transition-colors", isCollapsed ? "flex-col gap-3 py-3" : "")}>
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 rounded-full bg-accent/20 border border-accent/30 text-accent flex items-center justify-center font-mono text-sm font-bold shrink-0">
              GJ
            </div>
            {!isCollapsed && (
              <div className="min-w-0 flex flex-col">
                <span className="text-sm font-semibold text-text-primary truncate leading-tight font-sans">
                  Your Workspace
                </span>
                <span className="text-[10px] text-text-muted uppercase tracking-wider font-mono font-medium truncate">
                  Signed in
                </span>
              </div>
            )}
          </div>

          <button
            onClick={handleLogout}
            title="Sign Out"
            className="p-1.5 text-text-muted hover:text-red-400 hover:bg-red-500/10 rounded-badge transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </aside>
  );
}

export default Sidebar;
