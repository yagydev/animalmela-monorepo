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
