import { deleteProfile, logEvent, saveProfile } from "@/lib/db.ts";
import { handle, load, type Ctx } from "@/lib/http.ts";
import { parseCash } from "@/lib/validate.ts";

export const PATCH = (req: Request, ctx: Ctx) =>
  handle(async () => {
    const { id, profile } = await load(ctx);
    saveProfile(id, { ...profile, spareCash: parseCash((await req.json())?.spareCash) });
    logEvent(id, "cash_changed");
  });

export const DELETE = (_req: Request, ctx: Ctx) =>
  handle(async () => {
    const { id } = await load(ctx);
    deleteProfile(id);
  });
