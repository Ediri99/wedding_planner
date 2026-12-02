import Link from "next/link";
import { Monogram } from "@/components/brand/logo";
import { footerNav, site } from "@/lib/site";
import { currentYear } from "@/lib/year";

export async function SiteFooter() {
  const year = await currentYear();
  return (
    <footer className="mt-24 border-t border-beige bg-beige/60">
      <div className="container-page grid-page gap-y-10 py-16">
        <div className="col-span-4 flex flex-col gap-3">
          <Monogram className="h-12 w-12" />
          <p className="font-serif text-[22px] uppercase tracking-[0.24em]">{site.name}</p>
          <p className="font-serif text-[18px] italic text-taupe-deep">{site.tagline}</p>
        </div>
        {footerNav.map((group) => (
          <nav
            key={group.heading}
            aria-label={group.heading}
            className="col-span-2 lg:col-span-2 lg:col-start-auto"
          >
            <h2 className="text-eyebrow font-sans text-taupe-deep">{group.heading}</h2>
            <ul className="mt-4 flex flex-col gap-2">
              {group.links.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="text-[15px] hover:underline hover:underline-offset-4">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="border-t border-beige">
        <p className="container-page py-6 text-caption text-taupe-deep">
          © {year} {site.name}. Handcrafted in Sri Lanka.
        </p>
      </div>
    </footer>
  );
}
