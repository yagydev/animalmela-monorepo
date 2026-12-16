# Farmer services rollout

Set server secrets in the deployment environment and redeploy. Keep them out of public Next.js variables.

- For /weather configure OPENWEATHER_API_KEY with geocoding and five-day forecast access. Check a known Indian town and verify the displayed location and dates. Threshold warnings apply while viewing the forecast. There is no background alert delivery.
- For /kisaan-ai configure ANTHROPIC_API_KEY for optional classification and crop photo observations. Verify local guide lookup with consent off. With consent on, use a non-sensitive sample and verify the observation and expert referral. Browser speech features depend on device support.
- Use the application's MongoDB connection with index creation privileges. On staging create an equipment listing with rental rates, approve it, request dates using another account, quote as the owner and confirm as the renter. Check that overlapping dates disappear and cancellation releases them. Payments and handover are arranged between the parties.
- Sign in as an administrator to verify /admin/insights. Daily service counts use India dates. No questions or photos are needed in the analytics collection.
- Review scheme sources and update checked dates only after editorial verification. The finder suggests guides and does not adjudicate eligibility.
