# Metrics

## North Star metric

**Qualified savings reports per week** — completed reports that show at least $1,000/month in potential savings and include an email capture. This is the number that connects user value to Meterline revenue: a report only counts if the tool found real money and the user cared enough to be reachable. Raw traffic, signups, and daily active users are the wrong north star for a tool people use a few times a year, usually when a bill shocks them. What matters is how many genuinely inefficient, reachable workloads it surfaces each week.

## Three input metrics that drive it

1. **Report completion rate:** percentage of visitors who start the workload form (or plain-English intake) and reach results. This measures whether intake friction — especially token counts — is killing the funnel. Plain-English intake exists to move this number.
2. **High-savings rate:** percentage of completed reports showing over $1,000/month in savings. This measures audience quality. If it is near zero, distribution is reaching hobbyists instead of teams with real bills, and channels need to change before copy does.
3. **Email capture rate on high-savings reports:** percentage of over-$1,000/month reports that leave an email or book a call. This measures whether the report is trusted and valuable enough to act on, and whether the Meterline offer is framed at the right moment.

## What to instrument first

Instrument the funnel events before anything else: landing view, intake started (manual vs plain-English), intake parse success/failure/fallback, report completed with savings band (under $50, $50–$1,000, over $1,000), report saved/shared, email captured, call booked. Tag every event with acquisition source so channel quality (high-savings rate by source) is visible from week one. Also log LLM intake cost per day against the $5 cap, and parse-failure reasons, because AI cost and reliability are product risks, not just engineering details. No personal data in analytics events: savings bands and model names only, never emails or free-text descriptions.

## What number would make me change direction

If, after 1,000 completed reports from targeted channels, the high-savings rate is under 2% or email capture on high-savings reports is under 5%, the tool is reaching the wrong audience or the report is not credible enough to act on. At that point I would stop adding features, interview the users who did complete reports, and reconsider positioning — for example, narrowing to one workload type (support classification, document extraction) where savings are reliably large, rather than a general calculator. Conversely, if completion rate is under 25% while high-savings rate is healthy, direction is right and the fix is intake UX, not strategy.
