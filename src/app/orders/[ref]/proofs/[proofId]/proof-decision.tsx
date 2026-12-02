"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { TextArea } from "@/components/ui/field";
import { decideProof } from "../../actions";

export function ProofDecision({
  refCode,
  proofId,
  version,
  revisionsLeft,
}: {
  refCode: string;
  proofId: string;
  version: number;
  revisionsLeft: number;
}) {
  const router = useRouter();
  const [checked, setChecked] = useState(false);
  const [mode, setMode] = useState<"approve" | "changes">("approve");
  const [comment, setComment] = useState("");
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();

  function submit(decision: "approved" | "changes_requested") {
    setError(undefined);
    if (decision === "changes_requested" && !comment.trim()) return setError("Tell us what to change.");
    start(async () => {
      const res = await decideProof(refCode, proofId, version, decision, comment);
      if (res.error) setError(res.error);
      else router.push(`/orders/${refCode}`);
    });
  }

  return (
    <section className="flex flex-col gap-4 rounded-lg border border-espresso/20 bg-white p-6">
      <div role="group" aria-label="Your decision" className="flex gap-2">
        {(["approve", "changes"] as const).map((m) => (
          <button
            key={m}
            aria-pressed={mode === m}
            type="button"
            onClick={() => setMode(m)}
            className={"min-h-11 rounded-md px-4 text-label " + (mode === m ? "bg-beige text-espresso" : "text-taupe-deep underline underline-offset-4")}
          >
            {m === "approve" ? "Approve" : "Request changes"}
          </button>
        ))}
      </div>

      {mode === "approve" ? (
        <>
          <label className="flex gap-3 text-[15px]">
            <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} className="mt-1 h-5 w-5 accent-espresso" />
            <span>I have checked every name, date and word. We will make exactly version {version}.</span>
          </label>
          <div>
            <Button
              size="lg"
              disabled={!checked || pending}
              disabledReason={!checked ? "Confirm you have checked the wording." : undefined}
              onClick={() => submit("approved")}
            >
              {pending ? "Approving…" : `Approve version ${version}`}
            </Button>
          </div>
        </>
      ) : (
        <>
          <TextArea
            label="What should we change?"
            required
            maxLength={1000}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            helper={`${revisionsLeft} revision${revisionsLeft === 1 ? "" : "s"} left in your quotation. Further changes may change the price or date.`}
          />
          <div>
            <Button variant="secondary" size="lg" disabled={pending} onClick={() => submit("changes_requested")}>
              {pending ? "Sending…" : "Send change request"}
            </Button>
          </div>
        </>
      )}
      {error && (
        <p role="alert" className="text-caption text-error">
          ⚠ {error}
        </p>
      )}
    </section>
  );
}
