/** Pure helpers for the verified-badge workflow (no DB imports). */

export type VerificationStatus = 'none' | 'requested' | 'verified' | 'rejected';

/** Specification keys only an admin may set. Sellers' values are dropped. */
const ADMIN_ONLY_SPEC_KEYS = ['verifiedListing', 'verifiedBy', 'verifiedAt', 'verificationStatus'];

export function stripTrustFields(spec: Record<string, unknown>): Record<string, unknown> {
  const out = { ...spec };
  for (const k of ADMIN_ONLY_SPEC_KEYS) delete out[k];
  return out;
}

type TrustLike = { verificationStatus?: string; specifications?: Record<string, unknown> | null };

/** True only when an admin verified the listing (ignores legacy self-set flags). */
export function isAdminVerified(listing: TrustLike): boolean {
  return listing.verificationStatus === 'verified';
}

/**
 * Normalise a listing for public responses: `specifications.verifiedListing`
 * reflects the admin decision, so old seller-set flags never show a badge.
 */
export function withTrustedBadge<T extends TrustLike>(listing: T): T {
  const spec = { ...(listing.specifications || {}) };
  spec.verifiedListing = isAdminVerified(listing);
  return { ...listing, specifications: spec };
}
