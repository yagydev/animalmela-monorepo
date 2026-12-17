# Kisaan Mela rollout

## Configuration

Use the web workspace with the repository's Node 22 environment and Next.js 15.5.29. Configure MongoDB and existing authentication first. No seed data is needed.

- Set server-only `DATA_GOV_IN_API_KEY` for the [daily price feed](https://data.gov.in/apis/9ef84268-d588-465a-a308-a864a43d0070). Check the provider's terms, quota and coverage before enabling public traffic. The comparison uses up to 100 reported rows and labels historical dates. Without a key or on upstream failure, the page links to the official dataset.
- Set the Cloudflare R2 account, bucket, keys and public URL described in `lib/storage/r2.ts`. Uploads fail with HTTP 503 when storage is unavailable.
- Before rollout, review existing published news against the new source and expiry criteria. Older records missing the metadata will disappear from public feeds. Export originals before editing legacy entries. The workflow keeps the last ten saved versions of new editorial content.
- Confirm support phone and email with operations. No response deadline or office schedule is promised by the contact form.

## Publishing

Administrators use `/admin/editorial`. Save a draft, submit it for review, have another administrator check the source and approve, then publish. The two date-time inputs use the editor's local timezone. The public visibility window includes the publication instant and excludes the expiry instant. Archive before replacing a published item. A restored version returns to draft. Changes require the current revision, so concurrent edits can be rejected.

Workshop dates use India time. Completed workshops with a recording move to the recorded section. Other completed sessions remain in the archive until expiry. Choose an expiry after the intended archive period. Never enter invented dates, attendance figures or registration links.

The CMS API is `/api/cms/editorial`. GET accepts kind (news or workshop) and optional slug. POST accepts action, revision and either content for save, or kind and slug for review, approve, publish, archive and rollback. See `lib/editorial.ts` for fields.

## Marketplace

- The moderation queue at `/admin/livestock` now includes produce and equipment. New general produce and equipment listings expire after 30 days. Existing listings without expiry retain their moderation state. General sellers opt in to displaying a phone number.
- Signed-in buyers use `/marketplace/requests`. Requests last up to 90 days. Each request accepts up to 50 distinct sellers. A buyer can accept a quote or send one counteroffer to its seller. The first valid acceptance closes the request. Only the matched parties see each other's account contact details. No payment or escrow is involved.
- Test with separate buyer, seller and admin accounts in staging. Verify R2 image persistence, approval, reporting, expiry, quote acceptance and phone consent. Confirm dated market data against the provider. Check the published homepage HTML, robots, sitemap, search indexes and CDN cache after deployment.

## Checks

Run `npm test -- --runInBand` from web-frontend. Integration tests use an isolated MongoDB 7.0.24 process. The first run may download a test binary. Do not point tests at production.

## Mandi observations and alerts

- Configure a random server-only `CRON_SECRET` alongside `DATA_GOV_IN_API_KEY`. The web project's Vercel configuration requests a daily refresh at 12:30 UTC (18:00 IST). When deploying from another root, configure one scheduler to GET `/api/mandi/refresh` with a bearer token matching the secret. A missing secret disables access.
- The daily task rotates through up to 20 distinct market and commodity combinations, oldest attempts first. Multiple subscribers share a feed request. For more than 20 combinations, checks can take multiple days. Check scheduler logs for HTTP 503 and provider quota issues. No email or SMS provider is used.
- Searches and scheduled checks store validated observations by arrival date, market, district, state, crop, grade and variety. Windows cover up to 365 days and start empty. No missing dates are interpolated. A later report for the same day replaces the stored prices. Only same-day observations can produce new matches. The most recent match remains visible with its date until a target is changed or removed.
- [Official MSP reference for 2026–27](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2269182&lang=1&reg=3). Review rates and labels in `lib/mandi.ts` before changing seasons. Unsupported crops or ambiguous grades link to the source.

## Crop knowledge centre

The public calendar at `/crops` uses the ministry's Agricultural Statistics at a Glance 2024–25, appendices V and VII. Source page numbers refer to the PDF. Sowing and harvesting months are inclusive and approximate. Potato entries have harvest data only. Missing crops or seasons do not indicate unsuitable conditions.

Use **Crop guides** in `/admin/editorial` for a regional guide. Each crop has one guide slot. Record the source, audience region, agronomist, credentials and all subject sections. A second administrator must confirm that the named agronomist reviewed this revision before approval. This is a human attestation. The application cannot check professional credentials independently. Expired, archived and draft guides stay off public pages. The sourced calendar remains available without a published guide.

## Farmer services rollout

Set server secrets in the deployment environment and redeploy. Keep them out of public Next.js variables.

- For /weather configure OPENWEATHER_API_KEY with geocoding and five-day forecast access. Check a known Indian town and verify the displayed location and dates. Threshold warnings apply while viewing the forecast. There is no background alert delivery.
- For /kisaan-ai configure ANTHROPIC_API_KEY for optional classification and crop photo observations. Verify local guide lookup with consent off. With consent on, use a non-sensitive sample and verify the observation and expert referral. Browser speech features depend on device support.
- Use the application's MongoDB connection with index creation privileges. On staging create an equipment listing with rental rates, approve it, request dates using another account, quote as the owner and confirm as the renter. Check that overlapping dates disappear and cancellation releases them. Payments and handover are arranged between the parties.
- Sign in as an administrator to verify /admin/insights. Daily service counts use India dates. No questions or photos are needed in the analytics collection.
- Review scheme sources and update checked dates only after editorial verification. The finder suggests guides and does not adjudicate eligibility.

## Exhibitor applications

Sign in at /vendors/book-stall to apply for one stall per confirmed mela. Applications use the account contact with consent. Published events with stale verification or changed dates or venues require review before proceeding. For a changed schedule, withdraw the old application and reapply.

Administrators can open /vendors/book-stall?review=1 from the livestock admin dashboard. Confirm availability with the organiser before offering a stall. Use the same official stall code consistently, including any leading zeros. Enter the total fee in whole rupees and include size, facilities, cancellation terms and organiser contact. Administrators cannot approve their own applications.

Offers hold a stall until withdrawal or administrative decline. Confirmed exhibitors can cancel. Check the review queue regularly for unanswered offers. No automatic reminders, payment collection or refunds are provided. MongoDB needs index creation privileges for the two unique partial indexes on mela_exhibitors.

## Kisaan AI checks

Deploy the web project with server-only ANTHROPIC_API_KEY, DATA_GOV_IN_API_KEY and OPENWEATHER_API_KEY. Redeploy after changing environment variables. GET /api/assistant returns only configuration flags for the AI and mandi providers. A configured key can still be invalid or over quota.

- Ask about wheat in Punjab, then ask about Haryana. Clear chat and check that the next question starts fresh. The last ten exchanges live only on this page. The request carries the previous topic, region and market context. No image history is stored.
- Ask for PM-KISAN documents in each language. Without consent, the assistant searches the guide library. With consent, Claude may identify the topic and compose an extractive answer by referencing numbered passages. Only verified guide text is displayed. Check the source and review date.
- Test a non-sensitive photo with consent. The model can select multiple visual observations. Verify unclear images and provider failures, and test microphone permissions and speech synthesis on target devices.
- Ask for a commodity price and compare market, variety, date and modal price against the government feed. District names must match the provider. Older reports are historical. A separately labelled MSP is never a substitute for a market quote.
- Try tomorrow's weather in Ludhiana and check /weather with the same town. OpenWeather supports additional places and device coordinates. The hourly fallback queries fixed town centres only. Do not assume a missing probability is zero. Confirm deployment caching, respect MET Norway's traffic limits and retain the attribution in chat and weather.

### Town data

lib/kisaan/towns.json is derived from [GeoNames cities15000](https://download.geonames.org/export/dump/cities15000.zip) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Filter to IN with population at least 50,000 in administrative areas 23, 10, 36, 35, 24, 05 and 07. Keep unique ASCII names and round coordinates to three decimals. [MET Norway Locationforecast](https://api.met.no/weatherapi/locationforecast/2.0/) data are summarised by India date and wind is converted to km/h under the same licence.
