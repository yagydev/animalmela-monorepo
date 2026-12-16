import { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/seo/site';

/** Private, per-user or API paths that no crawler should fetch. */
const DISALLOW = [
  '/api/',
  '/dashboard/',
  '/admin/',
  '/marketplace/my-listings',
  '/marketplace/my-enquiries',
  '/marketplace/my-chats',
  '/vendor/',
];

/**
 * Search and AI-assistant crawlers we explicitly welcome, so that answers in ChatGPT,
 * Copilot/Bing, Perplexity, Claude and Google AI features can cite kisaanmela.com.
 * They are already covered by `*`, but naming them makes the intent unambiguous
 * and survives any future tightening of the `*` rule.
 */
export const AI_AND_SEARCH_CRAWLERS = [
  'OAI-SearchBot', // ChatGPT search
  'ChatGPT-User', // ChatGPT fetching a page for a user
  'GPTBot', // OpenAI model training
  'Bingbot', // Bing index, which ChatGPT search and Copilot rely on
  'Googlebot',
  'Google-Extended', // Gemini / Google AI
  'ClaudeBot',
  'Claude-User',
  'Claude-SearchBot',
  'PerplexityBot',
  'Perplexity-User',
  'Applebot',
  'Applebot-Extended',
  'DuckAssistBot',
  'meta-externalagent',
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: AI_AND_SEARCH_CRAWLERS, allow: '/', disallow: DISALLOW },
      { userAgent: '*', allow: '/', disallow: DISALLOW },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
