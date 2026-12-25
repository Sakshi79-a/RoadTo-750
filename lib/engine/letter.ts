import type { Issue, Profile } from "./types.ts";

const CLAIM: Record<Issue["kind"], (lender: string) => string> = {
  "not-mine": (l) =>
    `My credit report shows an account with ${l} that is not mine. I did not apply for it and did not authorise it. Please remove it, and ask ${l} for the KYC documents and application records it relied on.`,
  "paid-but-open": (l) =>
    `My credit report shows my account with ${l} as open. I have repaid it in full. Please update it to "Closed" with a zero balance. My closure letter or final payment receipt is attached.`,
  "wrong-late": (l) =>
    `My credit report shows a late payment on my account with ${l}. I paid on time. Please correct the payment history. My bank statement showing the payment is attached.`,
};

/** Blanks in [brackets] are for the user. We don't ask for or store PAN or account numbers. */
export function disputeLetter(profile: Profile, issue: Issue, today: string): string {
  return `Subject: Request to correct my credit report: ${issue.lender}

Date: ${today}
To: The Grievance Officer, [credit bureau name]
Copy: The Grievance Officer, ${issue.lender}

${CLAIM[issue.kind](issue.lender)}

Account number on the report: [copy from your report]
Report number and date: [copy from your report]

Section 21(3) of the Credit Information Companies (Regulation) Act, 2005 gives you 30 days to update this information. Under RBI's circular of 26 October 2023 (RBI/2023-24/72), I am entitled to ₹100 for each calendar day beyond 30 days that this complaint stays unresolved.

Please send the corrected report to this email address.

${profile.name}
[Phone number]`;
}
