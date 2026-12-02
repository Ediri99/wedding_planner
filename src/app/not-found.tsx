import { ButtonLink } from "@/components/ui/button";

/** Custom 404 with search and shop links (spec section 07). */
export default function NotFound() {
  return (
    <div className="container-page flex flex-col items-start gap-6 py-24">
      <p className="text-eyebrow text-taupe-deep">Page not found</p>
      <h1>This page has slipped away</h1>
      <p className="max-w-prose text-[17px] text-taupe-deep">
        It may have moved, or it is not part of this prototype yet. Try searching the designs instead.
      </p>
      <form action="/shop" role="search" className="flex w-full max-w-md">
        <label htmlFor="nf-search" className="sr-only">
          Search designs
        </label>
        <input
          id="nf-search"
          name="q"
          type="search"
          placeholder="Search designs"
          className="h-12 flex-1 rounded-l-md border border-r-0 border-taupe bg-white px-4 placeholder:text-taupe-deep"
        />
        <button type="submit" className="h-12 rounded-r-md bg-espresso px-5 text-label text-white hover:bg-espresso-hover">
          Search
        </button>
      </form>
      <ButtonLink href="/shop" variant="secondary">
        Shop all designs
      </ButtonLink>
    </div>
  );
}
