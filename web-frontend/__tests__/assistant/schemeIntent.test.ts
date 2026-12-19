import { localIntent } from '@/lib/assistant';
import { topic } from '@/lib/kisaan/language';

describe('guide search: scheme questions', () => {
  it.each([
    'farmers mathura sceme',
    'farmer scheme in mathura',
    'schemes for farmers',
    'skeem for farmers',
    'scheem for small farmers',
    'tractor subsidy',
    'किसान योजना मथुरा',
    'ਕਿਸਾਨ ਯੋਜਨਾ',
  ])('"%s" opens the scheme finder', (q) => {
    expect(localIntent(q)).toBe('schemes');
  });

  it.each(['database schema', 'scam call about my listing'])('"%s" is not a scheme question', (q) => {
    expect(localIntent(q)).not.toBe('schemes');
  });

  it('a named scheme still wins over the general finder', () => {
    expect(localIntent('pm kisan sceme')).toBe('pm-kisan');
  });

  it("the page's guide search sends the reported question to the scheme finder", () => {
    expect(topic('farmers mathura sceme')).toBe('schemes');
  });
});
