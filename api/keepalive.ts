/**
 * Daily keep-alive (Vercel Cron, see vercel.json).
 *
 * Supabase pauses free projects after about a week without activity, which
 * takes the whole site down. This runs one small real query every day so the
 * project stays awake. It only reads the public school name and sign-up policy.
 */
export async function GET(): Promise<Response> {
  const url = process.env.VITE_SUPABASE_URL;
  const key = process.env.VITE_SUPABASE_ANON_KEY;
  if (!url || !key)
    return Response.json({ ok: false, error: 'Supabase env vars missing' }, { status: 500 });

  const started = Date.now();
  try {
    const res = await fetch(`${url}/rest/v1/rpc/get_public_settings`, {
      method: 'POST',
      headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: '{}',
    });
    return Response.json(
      { ok: res.ok, status: res.status, ms: Date.now() - started },
      { status: res.ok ? 200 : 502, headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (err) {
    return Response.json(
      { ok: false, error: err instanceof Error ? err.message : 'fetch failed' },
      { status: 502, headers: { 'Cache-Control': 'no-store' } },
    );
  }
}
