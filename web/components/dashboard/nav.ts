import { Landmark, LayoutGrid, Package, Plus, ScanLine, Tag, type LucideIcon } from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Only highlight on an exact match (the Overview root). */
  exact?: boolean;
}

export const navItems: NavItem[] = [
  { href: "/dashboard", label: "Overview", icon: LayoutGrid, exact: true },
  { href: "/dashboard/orders", label: "Orders", icon: Package },
  { href: "/dashboard/listings", label: "Listings", icon: Tag },
  { href: "/dashboard/bond", label: "Bond", icon: Landmark },
  { href: "/dashboard/scan", label: "Scan", icon: ScanLine },
];

/** Opens the New listing dialog on the Listings page. */
export const newListingItem: NavItem = { href: "/dashboard/listings?new=1", label: "New listing", icon: Plus };

export const isActive = (pathname: string, item: NavItem) =>
  item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
