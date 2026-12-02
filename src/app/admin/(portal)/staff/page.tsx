import type { Metadata } from "next";
import { Suspense } from "react";
import { Badge } from "@/components/ui/badge";
import { requireStaffPage, roles, type StaffRole } from "@/lib/admin/auth";
import { db } from "@/lib/supabase/admin";
import { ActionForm } from "../../action-form";
import { addStaff, changeRole, removeStaff, resetMfa } from "../../staff-actions";
import { Card, PageHeader, Skeleton, input, label, when } from "../../ui";

export const metadata: Metadata = { title: "Staff and roles" };

export default function StaffPage() {
  return (
    <Suspense fallback={<Skeleton rows={5} />}>
      <StaffList />
    </Suspense>
  );
}

async function StaffList() {
  const me = await requireStaffPage("staff");
  const [{ data: rows }, { data: users }] = await Promise.all([
    db().from("staff").select("user_id, role, display_name, created_at").order("created_at"),
    db().auth.admin.listUsers({ perPage: 200 }),
  ]);
  const staff = (rows ?? []) as { user_id: string; role: StaffRole; display_name: string; created_at: string }[];
  const byId = new Map(users.users.map((u) => [u.id, u]));

  return (
    <>
      <PageHeader
        title="Staff and roles"
        intro="Give each person only the role they need. Everyone signs in with a password and an authenticator app."
      />
      <Card title="Roles" className="mb-6">
        <dl className="grid gap-2 text-[15px] sm:grid-cols-2">
          {roles.map((r) => (
            <div key={r.id}>
              <dt className="text-label">{r.label}</dt>
              <dd className="text-caption text-taupe-deep">{r.description}</dd>
            </div>
          ))}
        </dl>
      </Card>
      <div className="mb-6 flex flex-col gap-3">
        {staff.map((s) => {
          const u = byId.get(s.user_id);
          const mfa = (u?.factors ?? []).some((f) => f.status === "verified");
          return (
            <Card key={s.user_id}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="text-[15px]">
                  <p className="text-label">
                    {s.display_name} {s.user_id === me.userId && <span className="text-caption text-taupe-deep">(you)</span>}
                  </p>
                  <p className="text-caption text-taupe-deep">
                    {u?.email} · added {when(s.created_at)}
                    {u?.last_sign_in_at && ` · last sign-in ${when(u.last_sign_in_at)}`}
                  </p>
                </div>
                <Badge tone={mfa ? "success" : "warning"}>{mfa ? "Authenticator set up" : "Authenticator not set up yet"}</Badge>
              </div>
              <div className="mt-3 flex flex-wrap items-end gap-4">
                <ActionForm action={changeRole.bind(null, s.user_id)} submit="Change role" variant="secondary" resetOnSuccess={false} className="flex items-end gap-2">
                  <label className={label}>
                    Role
                    <select name="role" defaultValue={s.role} className={input}>
                      {roles.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </ActionForm>
                {mfa && (
                  <ActionForm
                    action={resetMfa.bind(null, s.user_id)}
                    submit="Reset authenticator"
                    variant="secondary"
                    confirm={`Reset ${s.display_name}'s authenticator? They will set up a new one at their next sign-in.`}
                    className="flex"
                  />
                )}
                {s.user_id !== me.userId && (
                  <ActionForm
                    action={removeStaff.bind(null, s.user_id)}
                    submit="Remove access"
                    variant="secondary"
                    confirm={`Remove ${s.display_name}'s access? Their login is blocked; their history stays in the audit log.`}
                    className="flex"
                  />
                )}
              </div>
            </Card>
          );
        })}
      </div>
      <Card title="Add a staff member">
        <p className="mb-3 text-caption text-taupe-deep">
          Share the temporary password with them in person or by phone, not by email. They should change it under Account after
          their first sign-in.
        </p>
        <ActionForm action={addStaff} submit="Add staff member" className="grid items-end gap-3 sm:grid-cols-2">
          <label className={label}>
            Name
            <input name="name" required maxLength={60} className={input} />
          </label>
          <label className={label}>
            Email
            <input name="email" type="email" required className={input} />
          </label>
          <label className={label}>
            Role
            <select name="role" required defaultValue="" className={input}>
              <option value="" disabled>
                Choose…
              </option>
              {roles.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.label}
                </option>
              ))}
            </select>
          </label>
          <label className={label}>
            Temporary password (12+ characters)
            <input name="password" type="text" required minLength={12} autoComplete="off" className={input} />
          </label>
        </ActionForm>
      </Card>
    </>
  );
}
