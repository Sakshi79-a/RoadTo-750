import { getProfile } from "./db.ts";
import { InputError } from "./validate.ts";
import type { Profile } from "./engine/types.ts";

export type Ctx = { params: Promise<{ id: string }> };

/** Runs a handler and turns bad input into a 400 with a message the user can act on. */
export async function handle(work: () => Promise<unknown>): Promise<Response> {
  try {
    return Response.json((await work()) ?? { ok: true });
  } catch (error) {
    if (error instanceof InputError) return Response.json({ error: error.message }, { status: 400 });
    if (error instanceof SyntaxError) return Response.json({ error: "That request wasn't valid JSON." }, { status: 400 });
    if (error instanceof NotFound) return Response.json({ error: "We can't find that plan. It may have been deleted." }, { status: 404 });
    console.error(error);
    return Response.json({ error: "Something broke on our side. Try again." }, { status: 500 });
  }
}

class NotFound extends Error {}

export async function load(ctx: Ctx): Promise<{ id: string; profile: Profile }> {
  const { id } = await ctx.params;
  const found = getProfile(id);
  if (!found) throw new NotFound();
  return { id, profile: found.profile };
}

/** Dates follow India, wherever the server runs. */
export const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
