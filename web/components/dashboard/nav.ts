import { Inbox, LayoutGrid, Plus, Rows3, Store, type LucideIcon } from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Only highlight on an exact match (the Overview root). */
  exact?: boolean;
  /** Shows the incoming-offers count badge. */
  badge?: "incomingOffers";
}

export const navItems: NavItem[] = [
  { href: "/dashboard", label: "Overview", icon: LayoutGrid, exact: true },
  { href: "/dashboard/repos", label: "Repos", icon: Rows3 },
  { href: "/dashboard/offers", label: "Offers", icon: Inbox, badge: "incomingOffers" },
  { href: "/dashboard/market", label: "Market", icon: Store },
];

export const newRepoItem: NavItem = { href: "/dashboard/new", label: "New repo", icon: Plus };

export const isActive = (pathname: string, item: NavItem) =>
  item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
