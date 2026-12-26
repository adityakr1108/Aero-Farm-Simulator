import pg from "pg";
import { betterAuth } from "better-auth";
import { getMigrations } from "better-auth/db/migration";

const { DATABASE_URL, PUBLIC_ORIGIN, BETTER_AUTH_SECRET, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET,
  RESEND_API_KEY, AUTH_EMAIL_FROM } = process.env;

if (!DATABASE_URL || !PUBLIC_ORIGIN || (BETTER_AUTH_SECRET?.length ?? 0) < 32) {
  throw new Error("Configure DATABASE_URL, PUBLIC_ORIGIN and a 32-character or longer BETTER_AUTH_SECRET.");
}

export const origin = new URL(PUBLIC_ORIGIN).origin;
export const db = new pg.Pool({ connectionString: DATABASE_URL, max: 5 });
export const googleEnabled = Boolean(GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET);
export const emailEnabled = Boolean(RESEND_API_KEY && AUTH_EMAIL_FROM);

async function sendAuthEmail(to, subject, url) {
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: AUTH_EMAIL_FROM, to, subject, text: `${subject}\n\n${url}` }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new Error(`Auth email delivery failed (${response.status})`);
}

const options = {
  baseURL: origin,
  database: db,
  secret: BETTER_AUTH_SECRET,
  rateLimit: { enabled: true },
  advanced: { ipAddress: { ipAddressHeaders: ["x-aerofarm-client-ip"] } },
  emailAndPassword: {
    enabled: emailEnabled,
    requireEmailVerification: true,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }) => sendAuthEmail(user.email, "Reset your AeroFarm password", url),
  },
  emailVerification: {
    sendOnSignUp: true,
    autoSignInAfterVerification: true,
    sendVerificationEmail: async ({ user, url }) => sendAuthEmail(user.email, "Verify your AeroFarm email", url),
  },
  socialProviders: googleEnabled ? { google: { clientId: GOOGLE_CLIENT_ID, clientSecret: GOOGLE_CLIENT_SECRET } } : {},
};

export const auth = betterAuth(options);

export async function migrate() {
  const lock = await db.connect();
  try {
    await lock.query("select pg_advisory_lock(842032751)");
    const { runMigrations } = await getMigrations(options);
    await runMigrations();
    await lock.query(`
      CREATE TABLE IF NOT EXISTS farm_runs (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        owner text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
        created_at timestamptz NOT NULL DEFAULT now(),
        summary jsonb NOT NULL,
        states jsonb NOT NULL
      );
      CREATE INDEX IF NOT EXISTS farm_runs_owner_created ON farm_runs(owner, created_at DESC);
      CREATE TABLE IF NOT EXISTS farm_cycles (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        owner text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
        crop_key text NOT NULL,
        start_date timestamptz NOT NULL DEFAULT now(),
        harvested_at timestamptz
      );
      CREATE UNIQUE INDEX IF NOT EXISTS farm_one_active_cycle ON farm_cycles(owner) WHERE harvested_at IS NULL;
      CREATE TABLE IF NOT EXISTS farm_tasks (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        cycle_id uuid NOT NULL REFERENCES farm_cycles(id) ON DELETE CASCADE,
        day_offset integer NOT NULL,
        task_date timestamptz NOT NULL,
        title text NOT NULL,
        description text NOT NULL,
        is_completed boolean NOT NULL DEFAULT false
      );
      CREATE INDEX IF NOT EXISTS farm_tasks_cycle ON farm_tasks(cycle_id, day_offset);
    `);
  } finally {
    await lock.query("select pg_advisory_unlock(842032751)").finally(() => lock.release());
  }
}
