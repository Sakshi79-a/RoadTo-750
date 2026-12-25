import { createProfile } from "@/lib/db.ts";
import { handle } from "@/lib/http.ts";
import { SAMPLES } from "@/lib/samples.ts";
import { parseProfile } from "@/lib/validate.ts";

export const POST = (req: Request) =>
  handle(async () => {
    const body = await req.json();
    const sample = SAMPLES.find((s) => s.id === body?.sample);
    return { id: createProfile(parseProfile(sample ? sample.profile : body), sample ? "sample" : "own") };
  });
