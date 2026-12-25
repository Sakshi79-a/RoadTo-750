import { setStepDone, undoStep } from "@/lib/db.ts";
import { buildPlan } from "@/lib/engine/plan.ts";
import { handle, load, today, type Ctx } from "@/lib/http.ts";
import { InputError } from "@/lib/validate.ts";

export const POST = (req: Request, ctx: Ctx) =>
  handle(async () => {
    const { id, profile } = await load(ctx);
    const { stepId, done } = await req.json();
    // Amounts and gains come from our own plan, never from the browser.
    const step = buildPlan(profile, today()).actions.find((a) => a.id === stepId);
    if (!step) throw new InputError("That step is no longer in your plan. Refresh the page.");
    if (done) setStepDone(id, { stepId: step.id, cash: Math.round(step.cash), gain: step.gain });
    else undoStep(id, step.id);
  });
