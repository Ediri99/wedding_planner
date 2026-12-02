import type { Metadata } from "next";
import { Suspense } from "react";
import { TrackForm } from "./track-form";

export const metadata: Metadata = { title: "Track an order", robots: { index: false } };

export default function TrackPage(props: PageProps<"/track">) {
  return (
    <div className="container-page max-w-xl py-12 lg:py-20">
      <h1 className="mb-3">Track your order</h1>
      <p className="mb-8 text-taupe-deep">
        Enter your order reference and the email you used. We will email you a private link to your order.
      </p>
      <Suspense>
        <Expired searchParams={props.searchParams} />
      </Suspense>
      <TrackForm />
    </div>
  );
}

async function Expired({ searchParams }: { searchParams: PageProps<"/track">["searchParams"] }) {
  const sp = await searchParams;
  if (!sp.expired) return null;
  return (
    <p role="status" className="mb-6 rounded-md border border-warning bg-white p-4 text-[15px] text-warning">
      That link has expired or is not valid. Request a new one below.
    </p>
  );
}
