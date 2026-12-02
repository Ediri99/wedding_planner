import "server-only";
import { createClient } from "@supabase/supabase-js";

let client: ReturnType<typeof createClient> | null = null;

/**
 * Service-role client. Bypasses row-level security, so it is only ever used
 * on the server, after the caller's access to the order has been checked.
 */
export function db() {
  if (!client) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) throw new Error("Supabase is not configured (see .env.example)");
    client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  }
  return client;
}

export class AppError extends Error {
  constructor(
    public status: 400 | 401 | 403 | 404 | 409 | 429 | 500,
    message: string,
  ) {
    super(message);
  }
}

/** Turns a PostgREST error from our functions (MV400…MV409) into an AppError. */
export function fromDb(error: { code?: string; message: string }): AppError {
  const m = /^MV(\d{3})$/.exec(error.code ?? "");
  if (m) return new AppError(Number(m[1]) as 400, error.message);
  console.error("[db]", error);
  return new AppError(500, "Something went wrong on our side. Please try again.");
}

/** Calls a database function and returns its data, throwing AppError on failure. */
export async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await db().rpc(fn as never, args as never);
  if (error) throw fromDb(error);
  return data as T;
}
