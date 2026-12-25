import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { checkIns, doneSteps, getProfile, logEvent } from "@/lib/db.ts";
import { today } from "@/lib/http.ts";
import { PlanView } from "./PlanView.tsx";

export const metadata: Metadata = { title: "Your plan · Road to 750", robots: { index: false } };

export default async function PlanPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const found = getProfile(id);
  if (!found) notFound();
  logEvent(id, "plan_viewed");
  const history = checkIns(id);
  return (
    <PlanView
      key={history.length} // a check-in starts a fresh month
      id={id} today={today()} sample={found.source === "sample"}
      profile={found.profile} done={doneSteps(id).map((s) => s.stepId)} history={history}
    />
  );
}
