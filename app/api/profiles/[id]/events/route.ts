import { logEvent } from "@/lib/db.ts";
import { handle, load, type Ctx } from "@/lib/http.ts";
import { InputError } from "@/lib/validate.ts";

/** Only things that happen purely in the browser. Everything else is logged where it happens. */
const FROM_BROWSER = ["letter_copied", "reminder_saved"] as const;

export const POST = (req: Request, ctx: Ctx) =>
  handle(async () => {
    const { id } = await load(ctx);
    const body = await req.json();
    const name = FROM_BROWSER.find((n) => n === body?.name);
    if (!name) throw new InputError("Unknown event.");
    logEvent(id, name);
  });
