// Worker secrets (wrangler secret put). Optional so a missing token sends no Access headers.
// Kept outside worker-configuration.d.ts because `cf-typegen` only sees vars.
interface Env {
  COFFEE_ACCESS_CLIENT_ID?: string;
  COFFEE_ACCESS_CLIENT_SECRET?: string;
}
