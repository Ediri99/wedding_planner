import "server-only";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { AppError, db } from "@/lib/supabase/admin";

export type StaffRole = "owner" | "catalogue" | "designer" | "finance" | "fulfilment";
export type Staff = { userId: string; email: string; role: StaffRole; name: string; label: string };

export const roles: { id: StaffRole; label: string; description: string }[] = [
  { id: "owner", label: "Owner", description: "Everything, including settings, staff and the audit log" },
  { id: "catalogue", label: "Catalogue", description: "Products, collections, options and prices" },
  { id: "designer", label: "Designer", description: "Orders and design proofs" },
  { id: "finance", label: "Finance", description: "Orders, payments and receipts, cash reports" },
  { id: "fulfilment", label: "Fulfilment", description: "Orders, production, dispatch and delivery" },
];

/**
 * Least privilege (spec section 21): each area of the admin lists the roles
 * that may use it. The owner may use every area.
 */
export const access = {
  dashboard: ["catalogue", "designer", "finance", "fulfilment"],
  orders: ["designer", "finance", "fulfilment"],
  quotes: [],
  payments: ["finance"],
  proofs: ["designer"],
  fulfilment: ["fulfilment"],
  catalogue: ["catalogue"],
  settings: [],
  staff: [],
  audit: [],
  export: ["finance"],
} satisfies Record<string, StaffRole[]>;
export type Area = keyof typeof access;

export function can(role: StaffRole, area: Area) {
  return role === "owner" || (access[area] as StaffRole[]).includes(role);
}

type Session = {
  userId: string;
  email: string;
  /** aal2 once the authenticator code has been checked in this session. */
  aal: "aal1" | "aal2";
  /** The user has a verified authenticator app. */
  enrolled: boolean;
  staff: { role: StaffRole; display_name: string } | null;
};

/** The signed-in Supabase user, whatever their MFA state. */
export async function currentSession(): Promise<Session | null> {
  // Always per request: never part of a prerendered shell.
  await connection();
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return null;
  const [{ data: aal }, { data: row }] = await Promise.all([
    supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
    db().from("staff").select("role, display_name").eq("user_id", data.user.id).maybeSingle(),
  ]);
  return {
    userId: data.user.id,
    email: data.user.email ?? "",
    aal: aal?.currentLevel === "aal2" ? "aal2" : "aal1",
    enrolled: aal?.nextLevel === "aal2",
    staff: row as Session["staff"],
  };
}

/**
 * Staff access needs all three: a valid sign-in, a row in `staff` (a login
 * alone grants nothing) and a session verified with the authenticator app
 * (MFA, spec section 21).
 */
export async function currentStaff(): Promise<Staff | null> {
  const s = await currentSession();
  if (!s || !s.staff || s.aal !== "aal2") return null;
  return {
    userId: s.userId,
    email: s.email,
    role: s.staff.role,
    name: s.staff.display_name,
    label: `staff:${s.staff.display_name}`,
  };
}

/** For pages: sends anyone who is not fully signed in to the right step. */
export async function requireStaffPage(area?: Area): Promise<Staff> {
  const s = await currentSession();
  if (!s || !s.staff) redirect("/admin/login");
  if (s.aal !== "aal2") redirect("/admin/mfa");
  const staff = (await currentStaff())!;
  if (area && !can(staff.role, area)) redirect("/admin?denied=1");
  return staff;
}

/** For actions: checks the area's roles. The owner can do everything. */
export async function requireArea(area: Area): Promise<Staff> {
  const staff = await currentStaff();
  if (!staff) throw new AppError(401, "Please sign in again.");
  if (!can(staff.role, area)) throw new AppError(403, "Your role does not allow this action.");
  return staff;
}

/** For actions: checks the role directly. The owner can do everything. */
export async function requireRole(...roles: StaffRole[]): Promise<Staff> {
  const staff = await currentStaff();
  if (!staff) throw new AppError(401, "Please sign in again.");
  if (staff.role !== "owner" && !roles.includes(staff.role)) {
    throw new AppError(403, "Your role does not allow this action.");
  }
  return staff;
}

/**
 * Appends to the audit log (append-only; spec sections 17 and 21). Keep
 * `changes` free of customer personal data and payment details.
 */
export async function audit(staff: Staff, action: string, entityType: string, entityId: string | null, changes: object = {}) {
  const { error } = await db()
    .from("audit_logs")
    .insert({ actor: staff.label, action, entity_type: entityType, entity_id: entityId, changes } as never);
  if (error) console.error("[audit]", error);
}
