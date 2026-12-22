# Landing Copy

## Hero

**Headline (10 words or fewer):** Your LLM bill is bigger than it needs to be.

**Subheadline (25 words or fewer):** Describe your workload in plain English. Get a deterministic, source-linked breakdown of what cheaper models, caching, batching, and routing would save you.

**Primary CTA:** Calculate my savings

**Secondary CTA:** See a sample report

**Trust line under the CTA:** Free. No login. Email only after you see your numbers.

## Social proof block (mocked — labelled as mocked)

> "We were sending every support ticket to a frontier model. The report showed classification could move to a small model and save us about $1,900 a month." — Mocked quote, engineering lead at a fictional Series A support-tools company.

> "The caching math alone paid for the five minutes it took." — Mocked quote, founding engineer at a fictional seed-stage AI startup.

These quotes are mocked for this assignment and must be replaced with real, permissioned quotes before launch.

## FAQ

**Is my data stored?**
Your workload inputs are calculated in your browser session and are only stored if you save a report or leave your email. A saved public report contains models, volumes, and savings figures — never your email or company name. Lead emails are stored server-side with row-level security and no public access.

**How accurate is this?**
Every price comes from an official provider pricing page, listed with its check date in PRICING_SOURCES.md, and all math is deterministic code you can audit — no LLM touches the numbers. Two assumptions are stated openly: routing sends 30% of easy requests to a small model, and committed capacity is a flat 20% off list. Cache write surcharges are excluded, which slightly overstates caching savings on high-churn workloads.

**Do I need an account?**
No. The calculator, results, and shareable report link all work without login. Email is asked for only after you have seen your results, if you want the report sent to you or price-drop alerts for your stack.

**What if my savings are small?**
Then the tool says so. If potential savings are under $50/month, it tells you your setup is already efficient and offers price-drop alerts instead of inventing savings or pushing a sales call.

**Why is this free?**
Meterline sells committed LLM capacity and routing. Teams with large, inefficient workloads are exactly who Meterline helps, so the calculator is a free lead-generation tool: useful first, sales conversation only if your savings justify one.
