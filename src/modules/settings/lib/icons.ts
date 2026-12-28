import {
  Building2,
  Calendar,
  Clock,
  Globe,
  Inbox,
  Laptop,
  Layers,
  LayoutDashboard,
  LifeBuoy,
  ListChecks,
  Mail,
  Scale,
  Settings,
  Share2,
  Users,
  type LucideIcon,
} from 'lucide-react';
import type { AdminScope } from './functionAccess';

export const SCOPE_ICONS: Record<AdminScope, LucideIcon> = {
  team: Users,
  company: Building2,
  group: Layers,
  custom: ListChecks,
  all: Globe,
};

const MODULE_ICONS: Record<string, LucideIcon> = {
  dashboard: LayoutDashboard,
  companies: Building2,
  sharing: Share2,
  employees: Users,
  accesses: Laptop,
  requests: Inbox,
  timeclock: Clock,
  support: LifeBuoy,
  calendar: Calendar,
  settings: Settings,
  legal: Scale,
  marketing: Mail,
};

export const moduleIcon = (moduleKey: string): LucideIcon => MODULE_ICONS[moduleKey] ?? Settings;
