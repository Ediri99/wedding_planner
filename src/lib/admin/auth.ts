import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppError, db } from "@/lib/supabase/admin";

export type StaffRole = "owner" | "catalogue" | "designer" | "finance" | "fulfilment";
export type Staff = { userId: string; role: StaffRole; name: string; label: string };

/**
 * Staff access for the interim order console. Being signed in is not enough:
 * the user also needs a row in `staff` (spec: explicit permission per role).
 * MFA enrolment is added with the full admin portal.
 */
export async function currentStaff(): Promise<Staff | null> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return null;
  const { data: row } = await db().from("staff").select("role, display_name").eq("user_id", data.user.id).maybeSingle();
  const s = row as { role: StaffRole; display_name: string } | null;
  if (!s) return null;
  return { userId: data.user.id, role: s.role, name: s.display_name, label: `staff:${s.display_name}` };
}

/** For pages: sends anyone who is not staff to the sign-in page. */
export async function requireStaffPage(): Promise<Staff> {
  const staff = await currentStaff();
  if (!staff) redirect("/admin/login");
  return staff;
}

/** For actions: checks the role too. The owner can do everything. */
export async function requireRole(...roles: StaffRole[]): Promise<Staff> {
  const staff = await currentStaff();
  if (!staff) throw new AppError(401, "Please sign in again.");
  if (staff.role !== "owner" && !roles.includes(staff.role)) {
    throw new AppError(403, "Your role does not allow this action.");
  }
  return staff;
}
