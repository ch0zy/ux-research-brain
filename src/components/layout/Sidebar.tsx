'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'
import {
  LayoutDashboard,
  Upload,
  ClipboardList,
  Search,
  MessageSquare,
  FileText,
  Map,
  Users,
  Database,
  Settings,
  Sparkles,
} from 'lucide-react'

const nav = [
  { href: '/',            label: 'Dashboard',     icon: LayoutDashboard },
  { href: '/consolidate', label: 'Central Brain',  icon: Sparkles },
  { href: '/upload',      label: 'Upload',         icon: Upload },
  { href: '/review',      label: 'Review Queue',   icon: ClipboardList },
  { href: '/findings',    label: 'Findings',       icon: Search },
  { href: '/ask',         label: 'Ask',            icon: MessageSquare },
  { href: '/themes',      label: 'Theme Map',      icon: Map },
  { href: '/segments',    label: 'Segments',       icon: Users },
  { href: '/reports',     label: 'Reports',        icon: FileText },
  { href: '/sources',     label: 'Sources',        icon: Database },
  { href: '/admin',       label: 'Admin',          icon: Settings },
]

export function Sidebar() {
  const pathname = usePathname()

  return (
    <aside className="w-56 min-h-screen border-r border-border bg-background flex flex-col shrink-0">
      <div className="p-4 border-b border-border">
        <h1 className="font-semibold text-sm tracking-tight">UX Research Brain</h1>
        <p className="text-xs text-muted-foreground mt-0.5">Central intelligence</p>
      </div>
      <nav className="flex-1 p-2">
        {nav.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className={cn(
              'flex items-center gap-2.5 px-3 py-2 rounded-md text-sm transition-colors mb-0.5',
              pathname === href || (href !== '/' && pathname.startsWith(href))
                ? 'bg-accent text-accent-foreground font-medium'
                : 'text-muted-foreground hover:text-foreground hover:bg-accent/50'
            )}
          >
            <Icon className="w-4 h-4 shrink-0" />
            {label}
          </Link>
        ))}
      </nav>
    </aside>
  )
}
