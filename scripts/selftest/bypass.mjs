// Protection Bypass for Automation, for the self-test's headless pages.
// A preview deployment sits behind the Vercel login; the header `x-vercel-protection-bypass: <secret>` gets past it.
//
// The secret reaches this process only as the env var VERCEL_AUTOMATION_BYPASS_SECRET (selftest.py sets it, and only
// when SELFTEST_BASE is not the production URL). It is added for the page's own origin with a route, never as the
// context's `extraHTTPHeaders`: that would send it to every origin (Supabase, ElevenLabs), break their CORS and leak it.
// On document loads the cookie variant is asked for too, so a later request that loses the header still gets in.
// Never logged.

export async function addBypass(context, url) {
  const secret = process.env.VERCEL_AUTOMATION_BYPASS_SECRET;
  if (!secret) return false;
  const origin = new URL(url).origin;
  await context.route(`${origin}/**`, (route) => {
    const req = route.request();
    const headers = { ...req.headers(), "x-vercel-protection-bypass": secret };
    if (req.resourceType() === "document") headers["x-vercel-set-bypass-cookie"] = "true";
    return route.continue({ headers });
  });
  return true;
}
