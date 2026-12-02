"use server";

import { refresh } from "next/cache";
import { audit, requireRole, roles, type StaffRole } from "@/lib/admin/auth";
import { AppError, db } from "@/lib/supabase/admin";
import type { AdminResult } from "./actions";

/** Staff and roles (spec section 21). Owner only. */

const fail = (e: unknown): AdminResult => {
  if (e instanceof AppError) return { error: e.message };
  console.error("[staff]", e);
  return { error: "Something went wrong. Please try again." };
};
const isRole = (r: string): r is StaffRole => roles.some((x) => x.id === r);

async function ownerCount() {
  const { count } = await db().from("staff").select("user_id", { count: "exact", head: true }).eq("role", "owner");
  return count ?? 0;
}

export async function addStaff(form: FormData): Promise<AdminResult> {
  try {
    const owner = await requireRole("owner");
    const email = String(form.get("email") ?? "").trim().toLowerCase();
    const name = String(form.get("name") ?? "").trim().slice(0, 60);
    const role = String(form.get("role") ?? "");
    const password = String(form.get("password") ?? "");
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { error: "Enter a valid email" };
    if (!name) return { error: "Enter their name" };
    if (!isRole(role)) return { error: "Choose a role" };
    if (password.length < 12) return { error: "The temporary password needs at least 12 characters" };

    const created = await db().auth.admin.createUser({ email, password, email_confirm: true });
    if (created.error || !created.data.user) {
      return { error: created.error?.message.includes("already") ? "That email already has an account." : "Could not create the login." };
    }
    const { error } = await db()
      .from("staff")
      .insert({ user_id: created.data.user.id, role, display_name: name } as never);
    if (error) {
      await db().auth.admin.deleteUser(created.data.user.id);
      throw new AppError(500, "Could not save the staff record");
    }
    await audit(owner, "staff.add", "staff", created.data.user.id, { role, name });
  } catch (e) {
    return fail(e);
  }
  refresh();
  return { ok: true };
}

export async function changeRole(userId: string, form: FormData): Promise<AdminResult> {
  try {
    const owner = await requireRole("owner");
    const role = String(form.get("role") ?? "");
    if (!isRole(role)) return { error: "Choose a role" };
    const { data } = await db().from("staff").select("role").eq("user_id", userId).maybeSingle();
    const current = (data as { role: StaffRole } | null)?.role;
    if (!current) throw new AppError(404, "Staff member not found");
    if (current === "owner" && role !== "owner" && (await ownerCount()) <= 1) {
      return { error: "There must always be at least one owner." };
    }
    await db().from("staff").update({ role } as never).eq("user_id", userId);
    await audit(owner, "staff.role", "staff", userId, { from: current, to: role });
  } catch (e) {
    return fail(e);
  }
  refresh();
  return { ok: true };
}

/** For a lost phone: removes their authenticator so they set up a new one at next sign-in. */
export async function resetMfa(userId: string): Promise<AdminResult> {
  try {
    const owner = await requireRole("owner");
    const { data, error } = await db().auth.admin.mfa.listFactors({ userId });
    if (error) throw new AppError(500, "Could not read their sign-in settings");
    for (const f of data.factors) await db().auth.admin.mfa.deleteFactor({ id: f.id, userId });
    await audit(owner, "staff.mfa_reset", "staff", userId, { factors: data.factors.length });
  } catch (e) {
    return fail(e);
  }
  refresh();
  return { ok: true };
}

/** Removes staff access and blocks the login. Their past actions stay in the audit log. */
export async function removeStaff(userId: string): Promise<AdminResult> {
  try {
    const owner = await requireRole("owner");
    if (userId === owner.userId) return { error: "You cannot remove yourself." };
    const { data } = await db().from("staff").select("role, display_name").eq("user_id", userId).maybeSingle();
    const row = data as { role: StaffRole; display_name: string } | null;
    if (!row) throw new AppError(404, "Staff member not found");
    if (row.role === "owner" && (await ownerCount()) <= 1) return { error: "There must always be at least one owner." };
    await db().from("staff").delete().eq("user_id", userId);
    // A ban ends their sessions at the next refresh and stops new sign-ins.
    await db().auth.admin.updateUserById(userId, { ban_duration: "876000h" });
    await audit(owner, "staff.remove", "staff", userId, { name: row.display_name, role: row.role });
  } catch (e) {
    return fail(e);
  }
  refresh();
  return { ok: true };
}
