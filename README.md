# Road to 750

Turns a credit score into a short to-do list: what to pay, by which date, and what it saves on a home loan.

## Run it

Needs Node 24 or newer.

```
npm install
npm run build
npm start
```

Open http://localhost:3750. Use `npm run dev` while changing code and `npm test` to run the tests.
To clear all saved data, stop the app and delete the `data` folder.

## How it works

1. The person enters numbers from their credit report, or picks a sample person.
2. `lib/engine` builds the plan. It is plain functions with no database or network, so the browser and the server run the same code.
3. Finished steps, check-ins and usage events are saved in SQLite (`lib/db.ts`).
4. At the monthly check-in the person enters their new score. We store it next to our estimate, which is how the estimates can be corrected later.

| Where | What |
|---|---|
| `lib/engine/score.ts` | Weights, curves and the estimated effect of a change |
| `lib/engine/plan.ts` | Which steps to suggest, in what order, and how to split cash across cards |
| `lib/engine/dates.ts` | When to pay so that it reaches the bureaus soonest |
| `lib/engine/homeloan.ts` | EMI and what each score band costs |
| `lib/engine/letter.ts` | The dispute letter |
| `lib/checkin.ts` | Rolls one month into the next |
| `app/api` | Five small endpoints |
| `app/metrics` | Where people drop off, and how far off the estimates were |

## What is fact and what is assumption

**From RBI**
- Lenders report as on the 9th, 16th, 23rd and last day of each month, including balance changes. In force from 1 July 2026. [Direction](https://www.rbi.org.in/Scripts/NotificationUser.aspx?Id=13180&Mode=0)
- Credit report complaints must be resolved in 30 days, then ₹100 is owed for each day of delay. [Circular](https://www.rbi.org.in/Scripts/NotificationUser.aspx?Id=12554)
- Each bureau gives one free full report a year. [Circular](https://www.rbi.org.in/Scripts/NotificationUser.aspx?Id=10590)

**Published estimates, not official**
- Factor weights of 35/30/15/10/10. [BankBazaar](https://www.bankbazaar.com/cibil/cibil-score-calculation.html)
- 750 as the line for the best rates, and 700 to 749 costing 0.25 to 0.5 points more. [Sure's blog](https://www.sure.financial/blog/loans-credit-report-home-loan-eligibility)

**Our own guesses, to be replaced with real data**
- The shape of each curve in `score.ts`, and halving every estimate to stay cautious.
- 650 to 699 costing 0.8 points more. It comes from one comparison table.
- 3 days for a payment to post.
- 8% as the best home loan rate. The person can change it.

## Not built yet

- Pulling the credit report automatically. That needs the person's consent and a bureau partner.
- Login. Anyone with a plan's link can open it, so don't put this online with real people's data as it is.
- Reminders by push or WhatsApp. For now there is a calendar file.
- Hosting. SQLite needs a server with a disk, so it won't keep data on a serverless host such as Vercel.
