import {
  LayoutDashboard, ListChecks, CalendarDays, Bell, Building2, TrendingUp, FileText, FileSignature,
  Package, FolderKanban, SquareCheckBig, CalendarRange, Clock, LifeBuoy, Globe, Search, Megaphone,
  Target, Clapperboard, Camera, PenTool, Plane, Wallet, BarChart3, Users, BookOpen, Folder, Sparkles,
  Workflow, Plug, Settings, ShieldCheck, Wrench, QrCode, Send, Link2, Contact, UserPlus, Timer, BadgeCheck,
  Server, LayoutTemplate, Files, CalendarCheck, Share2, LineChart, Receipt, PiggyBank, IdCard, Briefcase,
  KeyRound, ScrollText, Trash2, ClipboardCheck, Milestone, type LucideIcon,
} from "lucide-react";

/** Vaste iconenset. Opslag in de database gebeurt via de sleutel, nooit via het component. */
export const ICONS = {
  dashboard: LayoutDashboard, "my-work": ListChecks, calendar: CalendarDays, bell: Bell,
  clients: Building2, sales: TrendingUp, quote: FileText, contract: FileSignature, services: Package,
  projects: FolderKanban, tasks: SquareCheckBig, planning: CalendarRange, clock: Clock, support: LifeBuoy,
  web: Globe, seo: Search, marketing: Megaphone, ads: Target, content: Clapperboard, camera: Camera,
  design: PenTool, drone: Plane, finance: Wallet, reports: BarChart3, team: Users, knowledge: BookOpen,
  files: Folder, ai: Sparkles, automation: Workflow, integrations: Plug, settings: Settings,
  security: ShieldCheck, wrench: Wrench, qr: QrCode, transfer: Send, link: Link2,
  contacts: Contact, leads: UserPlus, "extra-hours": Timer, approvals: BadgeCheck, hosting: Server,
  "report-builder": LayoutTemplate, templates: Files, "calendar-check": CalendarCheck, share: Share2,
  "chart-line": LineChart, invoice: Receipt, costs: PiggyBank, personnel: IdCard, toolbox: Briefcase,
  roles: KeyRound, audit: ScrollText, trash: Trash2, onboarding: ClipboardCheck, phases: Milestone,
} satisfies Record<string, LucideIcon>;

export type IconKey = keyof typeof ICONS;
export const TOOL_ICON_OPTIONS: { key: IconKey; label: string }[] = [
  { key: "wrench", label: "Gereedschap" },
  { key: "qr", label: "QR-code" },
  { key: "transfer", label: "Bestandsoverdracht" },
  { key: "link", label: "Link" },
  { key: "web", label: "Website" },
  { key: "camera", label: "Camera" },
  { key: "design", label: "Ontwerp" },
  { key: "ai", label: "AI" },
];

export function iconFor(key: string): LucideIcon {
  return (ICONS as Record<string, LucideIcon>)[key] ?? Wrench;
}
