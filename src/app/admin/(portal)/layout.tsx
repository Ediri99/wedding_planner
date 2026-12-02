import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { can, requireStaffPage, roles, type Area } from "@/lib/admin/auth";
import { signOut } from "../actions";
import { NavLinks } from "./nav-links";

export const metadata: Metadata = { title: { default: "Admin", template: "%s | Admin" }, robots: { index: false } };

const sections: { title: string; links: { href: string; label: string; area: Area }[] }[] = [
  {
    title: "Work",
    links: [
      { href: "/admin", label: "Dashboard", area: "dashboard" },
      { href: "/admin/orders", label: "Orders", area: "orders" },
      { href: "/admin/payments", label: "Payments", area: "payments" },
      { href: "/admin/proofs", label: "Proofs", area: "proofs" },
    ],
  },
  {
    title: "Catalogue",
    links: [
      { href: "/admin/products", label: "Products", area: "catalogue" },
      { href: "/admin/collections", label: "Collections", area: "catalogue" },
      { href: "/admin/options", label: "Materials & options", area: "catalogue" },
    ],
  },
  {
    title: "Business",
    links: [
      { href: "/admin/settings", label: "Settings", area: "settings" },
      { href: "/admin/staff", label: "Staff & roles", area: "staff" },
      { href: "/admin/audit", label: "Audit log", area: "audit" },
    ],
  },
];

/** Admin portal frame (spec section 37): sidebar on desktop, stacked on mobile. */
export default function PortalLayout({ children }: { children: ReactNode }) {
  return (
    <div className="container-page py-8 lg:py-10">
      <div className="grid gap-8 lg:grid-cols-[200px_minmax(0,1fr)]">
        <Suspense fallback={<div className="h-40 animate-pulse rounded-lg bg-beige lg:h-96" aria-hidden="true" />}>
          <Sidebar />
        </Suspense>
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}

async function Sidebar() {
  const staff = await requireStaffPage();
  const visible = sections
    .map((s) => ({ title: s.title, links: s.links.filter((l) => can(staff.role, l.area)).map(({ href, label }) => ({ href, label })) }))
    .filter((s) => s.links.length > 0);
  return (
    <aside className="flex flex-col gap-5 lg:sticky lg:top-24 lg:self-start">
      <NavLinks sections={visible} />
      <div className="border-t border-beige pt-4 text-caption text-taupe-deep">
        <p className="text-espresso">{staff.name}</p>
        <p>{roles.find((r) => r.id === staff.role)?.label}</p>
        <div className="mt-2 flex gap-3">
          <Link href="/admin/account" className="text-burgundy underline underline-offset-4">
            Account
          </Link>
          <form action={signOut}>
            <button className="text-burgundy underline underline-offset-4">Sign out</button>
          </form>
        </div>
      </div>
    </aside>
  );
}
