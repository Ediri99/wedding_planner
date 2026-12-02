import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { Badge } from "@/components/ui/badge";
import { authorisedOrderId } from "@/lib/orders/access";
import { loadOrder, signedUrl } from "@/lib/orders/data";
import { NoAccess } from "../../no-access";
import { ProofDecision } from "./proof-decision";

export const metadata: Metadata = { title: "Design approval", robots: { index: false } };

/** Design approval (spec section 35): approve an exact, immutable version. */
export default function ProofPage(props: PageProps<"/orders/[ref]/proofs/[proofId]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ProofContent {...props} />
    </Suspense>
  );
}

async function ProofContent({ params }: PageProps<"/orders/[ref]/proofs/[proofId]">) {
  const { ref, proofId } = await params;
  const id = await authorisedOrderId(ref);
  const b = id ? await loadOrder(id, { forCustomer: true }) : null;
  const proof = b?.proofs.find((p) => p.id === proofId);
  if (!b || !proof) return <NoAccess />;
  const item = b.items.find((i) => i.id === proof.order_item_id)!;
  const versions = b.proofs.filter((p) => p.order_item_id === item.id).sort((x, y) => y.version - x.version);
  const latest = versions[0];
  const url = await signedUrl("proofs", proof.file_path);
  const decidable = proof.id === latest.id && proof.status === "current" && b.order.status === "awaiting_approval";
  const used = b.decisions.filter((d) => versions.some((v) => v.id === d.proof_id) && d.decision === "changes_requested").length;
  const allowance = b.quote?.revision_allowance ?? 0;

  return (
    <div className="container-page py-10 lg:py-16">
      <Link href={`/orders/${ref}`} className="text-label text-burgundy underline underline-offset-4">
        Back to order {ref}
      </Link>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <h1>
          {item.product_name}: proof version {proof.version}
        </h1>
        <Badge tone={proof.status === "approved" ? "success" : proof.status === "current" ? "info" : "neutral"}>
          {{ current: "Awaiting your decision", approved: "Approved", changes_requested: "Changes requested", superseded: "Replaced" }[proof.status]}
        </Badge>
      </div>
      {proof.id !== latest.id && (
        <p role="status" className="mt-4 rounded-md border border-warning bg-white p-4 text-[15px] text-warning">
          This is an older version.{" "}
          <Link href={`/orders/${ref}/proofs/${latest.id}`} className="underline">
            View the latest, version {latest.version}
          </Link>
          .
        </p>
      )}

      <div className="mt-8 grid-page gap-y-8">
        <div className="col-span-4 lg:col-span-7">
          <div className="overflow-hidden rounded-lg border border-beige bg-white">
            {url && proof.file_mime.startsWith("image/") ? (
              <a href={url} target="_blank" rel="noopener" title="Open full size">
                {/* Signed, private URL: next/image would cache it publicly. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={url} alt={`Proof version ${proof.version}: ${proof.spec.summary}`} className="h-auto w-full" />
              </a>
            ) : url ? (
              <p className="p-6">
                <a href={url} target="_blank" rel="noopener" className="text-burgundy underline">
                  Open proof version {proof.version} (PDF)
                </a>
              </p>
            ) : (
              <p className="p-6 text-taupe-deep">The proof file could not be loaded. Please refresh.</p>
            )}
          </div>
          <p className="mt-2 text-caption text-taupe-deep">Select the image to zoom. The link expires after ten minutes.</p>
        </div>

        <div className="col-span-4 flex flex-col gap-6 lg:col-span-5">
          <section className="rounded-lg border border-beige bg-white p-6">
            <h2 className="mb-3" style={{ fontSize: "var(--text-h5)" }}>
              Check spelling and date
            </h2>
            <dl className="flex flex-col gap-2 text-[15px]">
              <div>
                <dt className="text-caption text-taupe-deep">Names</dt>
                <dd className="text-[20px]">{proof.spec.names}</dd>
              </div>
              <div>
                <dt className="text-caption text-taupe-deep">Date</dt>
                <dd className="text-[20px]">{proof.spec.date}</dd>
              </div>
              {proof.spec.wording.length > 0 && (
                <div>
                  <dt className="text-caption text-taupe-deep">Wording</dt>
                  {proof.spec.wording.map((w) => (
                    <dd key={w}>{w}</dd>
                  ))}
                </div>
              )}
            </dl>
            {proof.note && <p className="mt-3 text-[15px] text-taupe-deep">Designer&apos;s note: {proof.note}</p>}
          </section>

          {decidable ? (
            <ProofDecision refCode={ref} proofId={proof.id} version={proof.version} revisionsLeft={Math.max(0, allowance - used)} />
          ) : (
            <p className="text-[15px] text-taupe-deep">
              {proof.status === "approved"
                ? "You approved this version. Any later change needs a new proof and approval."
                : "This version can no longer be approved."}
            </p>
          )}

          {versions.length > 1 && (
            <section>
              <h2 className="mb-2" style={{ fontSize: "var(--text-h6)" }}>
                All versions
              </h2>
              <ul className="flex flex-col gap-1 text-[15px]">
                {versions.map((v) => {
                  const d = b.decisions.find((x) => x.proof_id === v.id);
                  return (
                    <li key={v.id}>
                      <Link href={`/orders/${ref}/proofs/${v.id}`} className="text-burgundy underline underline-offset-4">
                        Version {v.version}
                      </Link>
                      {d?.comment && <span className="text-taupe-deep"> · “{d.comment}”</span>}
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
