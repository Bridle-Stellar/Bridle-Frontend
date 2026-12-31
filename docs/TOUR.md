# Your first 10 minutes with Bridle

Take a quick tour of the dashboard using made-up data. You don't need a
wallet or a backend, and nothing in this demo can sign or send a payment.

## Start the demo

Open the [live demo](https://bridle-stellar.github.io/Bridle-Frontend/), or
run `npm run dev:demo` from the project directory and open the local address
Vite prints. The local demo uses `.env.demo`; don't use `npm run dev` for this
tour, because that starts the normal app. On the Bridle welcome screen, click
**Open demo dashboard**. Expect a permanent **Demo data** banner and a made-up
wallet address at the top; those are reminders that no wallet or backend is
connected.

## Take the tour

### Overview

The **Overview** page gives you the quick health check: today's approved spend
is 55 XLM out of a 100 XLM daily cap, the remaining budget is shown below the
bar, and recent activity includes both approved and blocked payments. If
available, the agent-spend card groups today's approved payments by agent;
click **View all** in Recent activity to open the full history. [See the
Overview screenshot](screenshots/overview.png).

### Transactions

Click **Transactions** in the top navigation to see the spend-over-time chart
and transaction table. Try **Status** → **Rejected** to narrow the list, then
choose **All** to restore it; you can also filter by destination or date, use
**Next** for another page, and click **Export CSV** to download the matching
rows. Rejection reasons explain why a payment was blocked, and the sample
x402 entry is labelled as settled by the API. [See the Transactions
screenshot](screenshots/transactions.png).

### Policy

Click **Policy** to inspect the daily cap, per-call maximum, approved
destinations, and emergency stop. To try a harmless demo change, change the
per-call max from 25 to 30, click **Save**, review the old and new values, and
click **Sign & save**; the mock updates the demo policy without asking for a
wallet signature. You can also click **Stop all spending** and confirm with
**Sign & stop spending** to see the stop reflected on Overview, then return
here and choose **Resume spending** → **Sign & resume**. [See the policy
confirmation screenshot](screenshots/policy-confirm.png) and the [emergency
stop screenshot](screenshots/emergency-stop.png).

### Settings

Click **Settings** to see the demo agent, alert preferences, and session
controls. In **Alerts**, choose **50% of the daily cap**: because the sample
spend is already at 55%, an alert appears across the dashboard; dismiss it or
set the preference back to **80% of the daily cap**. The alert preference is
saved in this browser, while demo policy changes live only in the open
session; reloading the demo restores the sample policy. **Disconnect** returns
you to the welcome screen.

That's the tour: use the top navigation to revisit any screen, or reload to
start again with the original sample policy and transactions.
