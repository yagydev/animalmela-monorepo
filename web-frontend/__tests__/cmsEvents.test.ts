import { fetchPublishedEvents } from '../lib/cmsEvents';
import { Event } from '../lib/models/CMSModels';

jest.mock('../lib/dbConnect', () => ({ __esModule: true, default: jest.fn() }));
jest.mock('../lib/models/CMSModels', () => ({ Event: { find: jest.fn() } }));
jest.mock('../lib/melaStaticFallback', () => ({
  getStaticMelaEventsForListing: () => [{ slug: 'fallback' }],
}));

const env = process.env;
const originalFetch = global.fetch;
const lean = jest.fn();

beforeEach(() => {
  process.env = { ...env, VERCEL: '1', VERCEL_URL: 'protected.vercel.app' };
  delete process.env.DISABLE_MELE_STATIC_FALLBACK;
  global.fetch = jest.fn();
  (Event.find as jest.Mock).mockReturnValue({
    select: jest.fn().mockReturnThis(),
    sort: jest.fn().mockReturnThis(),
    limit: jest.fn().mockReturnThis(),
    lean,
  });
});

afterEach(() => {
  const requests = global.fetch;
  global.fetch = originalFetch;
  process.env = env;
  jest.restoreAllMocks();
  expect(requests).not.toHaveBeenCalled();
});

test('prefers published database events', async () => {
  lean.mockResolvedValueOnce([{ slug: 'published' }]);
  expect(await fetchPublishedEvents()).toEqual([{ slug: 'published' }]);
  expect(Event.find).toHaveBeenCalledWith({ status: 'published' });
});

test('uses static events when the collection is empty', async () => {
  lean.mockResolvedValueOnce([]);
  expect(await fetchPublishedEvents()).toEqual([{ slug: 'fallback' }]);
});

test('logs a database failure and serves static events', async () => {
  const log = jest.spyOn(console, 'error').mockImplementation(() => {});
  const error = new Error('offline');
  lean.mockRejectedValueOnce(error);
  expect(await fetchPublishedEvents()).toEqual([{ slug: 'fallback' }]);
  expect(log).toHaveBeenCalledWith('Events DB load failed:', error);
});

test('respects disabled fallback', async () => {
  process.env.DISABLE_MELE_STATIC_FALLBACK = '1';
  lean.mockResolvedValueOnce([]);
  expect(await fetchPublishedEvents()).toEqual([]);
});
