/**
 * @jest-environment node
 */
import { unexpectedFailure } from '../../lib/auth/session';

describe('unexpectedFailure', () => {
  beforeEach(() => jest.spyOn(console, 'error').mockImplementation(() => {}));
  afterEach(() => jest.restoreAllMocks());

  it('reports an unreachable database as 503 DATABASE_UNAVAILABLE', async () => {
    // The error Atlas gives when the caller's IP is not on the access list.
    const e = new Error(
      "Could not connect to any servers in your MongoDB Atlas cluster. One common reason is that you're trying to access the database from an IP that isn't whitelisted."
    );
    e.name = 'MongooseServerSelectionError';
    const res = unexpectedFailure('otp/request', e);
    expect(res.status).toBe(503);
    const body = await res.json();
    expect(body.success).toBe(false);
    expect(body.data.code).toBe('DATABASE_UNAVAILABLE');
  });

  it('keeps other errors as a plain 500', async () => {
    const res = unexpectedFailure('otp/request', new TypeError('x is undefined'), 'Failed to send OTP');
    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body.message).toBe('Failed to send OTP');
    expect(body.data.code).toBeUndefined();
  });
});
