import { cropKeys } from '../../crops';
import { SEVERE_ANIMAL } from '../../kisaan/language';
import { townIn } from '../../kisaan/weather';
import { SCHEME_GUIDES } from '../../schemes/schemeGuides';
import type { Grounding } from '../chat';

/** The plan's route enum (doc 05). */
export const ROUTES = [
  'WEATHER', 'MANDI', 'CROP', 'SCHEME', 'PRODUCT', 'EQUIPMENT', 'LIVESTOCK', 'IMAGE', 'PERSONALIZED', 'SUPPORT', 'GENERAL', 'CLARIFY',
] as const;
export type Route = (typeof ROUTES)[number];
export type RiskFlag = 'vet-urgent' | 'chemical-or-diagnosis';

/**
 * Routes a question from the free, tested grounding (the site's own matching) — never from the
 * model — so safety routing cannot be talked out of. Missing details that a tool needs give CLARIFY.
 */
export function classify(question: string, g: Grounding, personal: boolean): { route: Route; risks: RiskFlag[]; missing: string[] } {
  const intent = g.context.intent ?? '';
  const risks: RiskFlag[] = [];
  if (intent === 'vet' || SEVERE_ANIMAL.test(question)) risks.push('vet-urgent');
  if (intent === 'expert') risks.push('chemical-or-diagnosis');
  const crop = cropKeys.some((k) => k === intent);
  const route: Route =
    intent === 'vet' || intent === 'livestock'
      ? 'LIVESTOCK'
      : intent === 'weather'
        ? 'WEATHER'
        : crop && g.context.market
          ? 'MANDI'
          : intent === 'mandi'
            ? 'MANDI'
            : intent === 'schemes' || SCHEME_GUIDES.some((s) => s.slug === intent)
              ? 'SCHEME'
              : intent === 'buy'
                ? 'PRODUCT'
                : intent === 'rentals'
                  ? 'EQUIPMENT'
                  : intent === 'support'
                    ? 'SUPPORT'
                    : intent === 'photo'
                      ? 'IMAGE'
                      : personal
                        ? 'PERSONALIZED'
                        : crop || intent === 'calendar' || intent === 'expert'
                          ? 'CROP'
                          : 'GENERAL';
  const missing: string[] = [];
  if (route === 'WEATHER' && !g.context.city && !townIn(question)) missing.push('town');
  if (route === 'MANDI' && !crop) missing.push('crop');
  return { route: missing.length ? 'CLARIFY' : route, risks, missing };
}

/** Registry tools the model may choose on each route; anything else it asks for is refused. */
export const ROUTE_TOOLS: Record<Route, string[]> = {
  WEATHER: ['get_current_weather', 'get_forecast'],
  MANDI: ['get_mandi_prices', 'compare_mandis'],
  CROP: ['search_crop_knowledge', 'get_crop_context', 'get_forecast'],
  SCHEME: ['search_schemes', 'check_scheme_rules'],
  PRODUCT: ['search_products', 'get_product_details'],
  EQUIPMENT: ['search_equipment', 'get_rental_details'],
  LIVESTOCK: ['search_livestock_knowledge'],
  SUPPORT: ['search_support', 'get_listing_status'],
  PERSONALIZED: ['get_farm_profile', 'get_crop_context', 'get_forecast', 'get_mandi_prices', 'search_crop_knowledge'],
  GENERAL: ['search_crop_knowledge', 'search_schemes', 'search_support', 'get_forecast', 'get_mandi_prices'],
  IMAGE: [],
  CLARIFY: [],
};

/** Routes that search the knowledge base first (as the chat did before: not for listings or help). */
export const RETRIEVES: Route[] = ['CROP', 'SCHEME', 'GENERAL', 'PERSONALIZED'];
