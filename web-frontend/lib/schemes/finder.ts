import { SCHEME_GUIDES } from './schemeGuides';

export const needs = {
  income: ['pm-kisan'],
  insurance: ['pmfby'],
  credit: ['kcc', 'aif', 'pmfme'],
  irrigation: ['pmksy', 'pm-kusum'],
  soil: ['soil-health-card', 'pkvy'],
  livestock: ['nlm', 'kcc'],
  machinery: ['mechanisation'],
  processing: ['pmfme', 'aif'],
  markets: ['e-nam'],
};
export const profiles = {
  owner: ['pm-kisan', 'pmfby', 'kcc', 'pmksy', 'soil-health-card', 'pkvy', 'pm-kusum', 'e-nam'],
  tenant: ['kcc', 'pmfby', 'soil-health-card', 'pkvy'],
  group: ['aif', 'nlm', 'pmfme', 'mechanisation', 'e-nam', 'pkvy', 'kcc'],
  enterprise: ['aif', 'nlm', 'pmfme', 'mechanisation'],
};
export function shortlist(need: string, profile: string) {
  const filter = (map: Record<string, string[]>, key: string, slug: string) =>
    !key || (Object.prototype.hasOwnProperty.call(map, key) && map[key].includes(slug));
  return SCHEME_GUIDES.filter((g) => filter(needs, need, g.slug) && filter(profiles, profile, g.slug));
}
