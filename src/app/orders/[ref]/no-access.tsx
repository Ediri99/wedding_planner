import { ButtonLink } from "@/components/ui/button";

/**
 * Shown both when an order does not exist and when this browser has no
 * access to it, so a reference alone reveals nothing.
 */
export function NoAccess() {
  return (
    <div className="container-page py-16">
      <div className="mx-auto max-w-xl rounded-lg border border-beige bg-white px-6 py-12 text-center">
        <h1 style={{ fontSize: "var(--text-h3)" }}>Open your order from your email</h1>
        <p className="mt-3 text-taupe-deep">
          For your privacy, orders open only from the personal link we email you. If the link has expired, we can send a
          new one.
        </p>
        <ButtonLink href="/track" size="lg" className="mt-6">
          Email me a new link
        </ButtonLink>
      </div>
    </div>
  );
}
