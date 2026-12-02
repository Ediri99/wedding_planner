// Creates (or updates) a staff login for the order console.
// Usage: node --env-file=.env.local scripts/add-staff.mjs <email> <password> <role> "<display name>"
// Roles: owner, catalogue, designer, finance, fulfilment
import { createClient } from "@supabase/supabase-js";

const [email, password, role = "owner", name = "Owner"] = process.argv.slice(2);
if (!email || !password) {
  console.error('Usage: node --env-file=.env.local scripts/add-staff.mjs <email> <password> <role> "<name>"');
  process.exit(1);
}
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});

let userId;
const created = await db.auth.admin.createUser({ email, password, email_confirm: true });
if (created.error) {
  const { data } = await db.auth.admin.listUsers();
  userId = data.users.find((u) => u.email === email)?.id;
  if (!userId) throw created.error;
} else {
  userId = created.data.user.id;
}
const { error } = await db.from("staff").upsert({ user_id: userId, role, display_name: name });
if (error) throw error;
console.log(`Staff ready: ${email} (${role})`);
