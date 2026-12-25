import { closeMonth } from "@/lib/checkin.ts";
import { doneSteps, saveCheckIn } from "@/lib/db.ts";
import { handle, load, type Ctx } from "@/lib/http.ts";
import { parseScore } from "@/lib/validate.ts";

export const POST = (req: Request, ctx: Ctx) =>
  handle(async () => {
    const { id, profile } = await load(ctx);
    const body = await req.json();
    const actual = parseScore(body?.score);
    const fixed = Array.isArray(body?.fixedIssues) ? body.fixedIssues.map(String) : [];
    const { predicted, next } = closeMonth(profile, doneSteps(id), fixed, actual);
    saveCheckIn(id, next, { before: profile.score, predicted, actual });
  });
