import type { Metadata } from "next";
import { ProfileForm } from "@/components/ProfileForm.tsx";

export const metadata: Metadata = { title: "Your numbers · Road to 750" };

export default function Start() {
  return (
    <div className="narrow">
      <h1>Your numbers</h1>
      <p>
        Have your credit report open. Each bureau must give you one free full report a year, and checking it never lowers your score.
        We don&apos;t ask for your PAN, phone or account numbers.
      </p>
      <ProfileForm />
    </div>
  );
}
