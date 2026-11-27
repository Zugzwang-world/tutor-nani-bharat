// The no-keys mode's own Supabase stand-in: status, events, query, broadcast. The handlers and the rules are in
// lib/local/routes.ts. connection(): these answer per request, never prerendered (a build-time status would bake
// the build machine's env into the image).
import { connection } from "next/server";
import * as local from "@/lib/local/routes";

const notFound = () => Response.json({ error: "not found" }, { status: 404 });

export async function GET(req: Request, ctx: RouteContext<"/api/local/[...path]">) {
  await connection();
  const { path } = await ctx.params;
  const route = path.join("/");
  if (route === "status") return local.status();
  if (route === "events") return local.events(req.signal);
  return notFound();
}

export async function POST(req: Request, ctx: RouteContext<"/api/local/[...path]">) {
  const { path } = await ctx.params;
  const route = path.join("/");
  if (route === "query") return local.query(req);
  if (route === "broadcast") return local.broadcast(req);
  return notFound();
}
