import { isAdminVerified, stripTrustFields, withTrustedBadge } from '../../lib/marketplace/trustFields';
import { parseListingInput } from '../../lib/marketplace/listingInput';

describe('verified badge is admin-only', () => {
  it('drops seller-supplied trust fields from specifications', () => {
    const out = stripTrustFields({ breed: 'Gir', verifiedListing: true, verificationStatus: 'verified' });
    expect(out).toEqual({ breed: 'Gir' });
  });

  it('parseListingInput never passes verifiedListing through', () => {
    const r = parseListingInput({ specifications: { breed: 'Gir', verifiedListing: true } }, { partial: true });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.data.specifications).toEqual({ breed: 'Gir' });
  });

  it('a legacy self-set flag does not show a badge', () => {
    const l = withTrustedBadge({ specifications: { verifiedListing: true } });
    expect(l.specifications?.verifiedListing).toBe(false);
    expect(isAdminVerified({ verificationStatus: 'requested' })).toBe(false);
  });

  it('an admin-verified listing shows the badge', () => {
    const l = withTrustedBadge({ verificationStatus: 'verified', specifications: { breed: 'Gir' } });
    expect(l.specifications).toEqual({ breed: 'Gir', verifiedListing: true });
  });
});
