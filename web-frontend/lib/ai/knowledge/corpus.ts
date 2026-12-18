import { createHash } from 'node:crypto';
import { calendarSource, cropKeys, crops, describe, seasons, states, topics, type Crop } from '../../crops';
import type { z } from 'zod';
import { careTopics, type LivestockGuide, type Species, type cropGuide } from '../../editorial';
import { SCHEME_GUIDES, isGuideStale, type SchemeGuide } from '../../schemes/schemeGuides';

/**
 * Kisaan AI knowledge base, built only from content KisaanMela already publishes and has checked:
 * - scheme guides checked against official sources (stale guides are left out);
 * - state crop calendars from the government's Agricultural Statistics at a Glance 2024–25;
 * - crop guides published through the editorial workflow and reviewed by a named agronomist;
 * - livestock care guides published the same way and reviewed by a named veterinarian.
 * Nothing is scraped or copied from elsewhere. A document without rights, a source, and a review
 * date or official edition is rejected (see `admit`).
 */

export type Domain = 'scheme' | 'calendar' | 'crop-guide' | 'livestock-guide';

export type KnowledgeDoc = {
  docId: string;
  domain: Domain;
  title: string;
  /** KisaanMela page that shows the same content. */
  href: string;
  /** Official or reviewed source the content was checked against. */
  source: string;
  rights: string;
  /** Who checked it: a team or a named reviewer with credentials. */
  reviewedBy: string;
  /** ISO date the content was last checked, or the official edition for dated publications. */
  checkedOn?: string;
  edition?: string;
  crop?: Crop;
  states?: string[];
  /** Livestock guides: the species and the region the guide was written for. */
  species?: Species;
  region?: string;
  sections: { heading: string; text: string }[];
};

export type Chunk = {
  chunkId: string;
  docId: string;
  /** Hash of the document's content: changes whenever the document changes. */
  docVersion: string;
  heading: string;
  text: string;
};

export type Corpus = { version: string; docs: KnowledgeDoc[]; chunks: Chunk[]; rejected: string[] };

const SITE_RIGHTS = 'KisaanMela summary of public government information, linked to the official source';
const sha = (s: string) => createHash('sha256').update(s).digest('hex');

export function schemeDocs(now = new Date()): KnowledgeDoc[] {
  return SCHEME_GUIDES.filter((g) => !isGuideStale(g, now)).map((g: SchemeGuide) => {
    const list = (items?: string[]) => (items ?? []).join('\n');
    const howTo = [
      list(g.howToApply),
      'Apply at: ' + g.applyAt.label + ' (' + g.applyAt.url + ')',
      g.statusCheck ? 'Check status: ' + g.statusCheck.label + ' (' + g.statusCheck.url + ')' : '',
      g.helpline ? 'Helpline: ' + g.helpline.label + ' ' + g.helpline.number : '',
    ]
      .filter(Boolean)
      .join('\n');
    return {
      docId: 'scheme:' + g.slug,
      domain: 'scheme' as const,
      title: g.shortName + ' (' + g.name + ')',
      href: '/schemes/' + g.slug,
      source: g.sources[0]?.url ?? g.applyAt.url,
      rights: SITE_RIGHTS,
      reviewedBy: 'KisaanMela team, checked against ' + g.sources.map((s) => s.label).join('; '),
      checkedOn: g.checkedOn,
      sections: [
        { heading: 'Purpose', text: g.purpose + '\nRun by: ' + g.authority },
        { heading: 'Benefits', text: list(g.benefits) },
        { heading: 'Who can apply', text: list(g.eligibility) + (g.exclusions ? '\nNot eligible:\n' + list(g.exclusions) : '') },
        { heading: 'Documents', text: list(g.documents) },
        { heading: 'How to apply', text: howTo },
        { heading: 'Warnings', text: list(g.warnings) },
      ].filter((s) => s.text.trim()),
    };
  });
}

export function calendarDocs(): KnowledgeDoc[] {
  return cropKeys.flatMap((crop) => {
    const rows = seasons.filter((s) => s.crop === crop);
    if (!rows.length) return [];
    const [name, hindi] = crops[crop];
    return [
      {
        docId: 'calendar:' + crop,
        domain: 'calendar' as const,
        title: name + ' (' + hindi + ') sowing and harvest calendar',
        href: '/crops/' + crop,
        source: calendarSource,
        rights: 'Government of India publication (Agricultural Statistics at a Glance), cited with page numbers',
        reviewedBy: 'Department of Agriculture and Farmers Welfare (official statistics)',
        edition: '2024–25',
        crop,
        states: Array.from(new Set(rows.map((r) => r.state))),
        sections: rows.map((r) => ({
          heading: name + ' in ' + states[r.state] + ' · ' + r.season,
          text:
            name + ' in ' + states[r.state] + ', ' + r.season + ' season: sowing ' +
            (r.sow ? describe(r.sow) : 'not given in this source') + ', harvest ' + describe(r.harvest) +
            '. Typical months for the state, not exact dates for a field. Source page ' + r.page + '.',
        })),
      },
    ];
  });
}

type CropGuide = z.infer<typeof cropGuide>;
const GUIDE_TOPICS = Object.keys(topics) as (keyof typeof topics)[];
export function cropGuideDocs(guides: CropGuide[]): KnowledgeDoc[] {
  return guides.map((g) => ({
    docId: 'crop-guide:' + g.slug,
    domain: 'crop-guide' as const,
    title: g.title,
    href: '/crops/' + g.slug,
    source: g.source,
    rights: 'KisaanMela editorial content',
    reviewedBy: g.agronomist + ', ' + g.credentials,
    checkedOn: g.checkedOn,
    crop: g.slug,
    sections: [
      { heading: 'Overview · ' + g.region, text: g.description },
      ...GUIDE_TOPICS.map((k) => ({ heading: topics[k], text: g[k] })),
    ],
  }));
}

export function livestockGuideDocs(guides: LivestockGuide[]): KnowledgeDoc[] {
  return guides.map((g) => ({
    docId: 'livestock-guide:' + g.slug,
    domain: 'livestock-guide' as const,
    title: g.title,
    href: '/livestock-care/' + g.slug,
    source: g.source,
    rights: 'KisaanMela editorial content',
    reviewedBy: g.veterinarian + ', ' + g.credentials,
    checkedOn: g.checkedOn,
    species: g.species,
    region: g.region,
    sections: [
      { heading: 'Overview · ' + g.region, text: g.description },
      ...(Object.keys(careTopics) as (keyof typeof careTopics)[]).map((k) => ({ heading: careTopics[k], text: g[k] })),
    ],
  }));
}

/** Ingestion rule: rights, a source, a reviewer, and a review date or official edition. */
export function admit(doc: KnowledgeDoc): string | undefined {
  if (!doc.rights) return 'no rights statement';
  if (!/^https:\/\//.test(doc.source)) return 'no https source';
  if (!doc.reviewedBy) return 'no reviewer';
  if (!doc.checkedOn && !doc.edition) return 'no review date or edition';
  if (!doc.sections.length) return 'empty';
}

/** About 800 tokens; longer sections are split on line breaks with one line of overlap. */
const MAX_CHARS = 3000;
function split(text: string): string[] {
  if (text.length <= MAX_CHARS) return [text];
  const lines = text.split('\n');
  const parts: string[] = [];
  let current: string[] = [];
  for (const line of lines) {
    if (current.length && current.join('\n').length + line.length > MAX_CHARS) {
      parts.push(current.join('\n'));
      current = [current[current.length - 1]];
    }
    current.push(line);
  }
  if (current.length) parts.push(current.join('\n'));
  return parts;
}

export function buildCorpus(docs: KnowledgeDoc[]): Corpus {
  const rejected: string[] = [];
  const seen = new Set<string>();
  const admitted = docs.filter((d) => {
    const why = admit(d) ?? (seen.has(d.docId) ? 'duplicate' : undefined);
    seen.add(d.docId);
    if (why) rejected.push(d.docId + ': ' + why);
    return !why;
  });
  const chunks = admitted.flatMap((d) => {
    const docVersion = sha(JSON.stringify(d)).slice(0, 16);
    return d.sections.flatMap((s, i) =>
      split(s.text).map((text, j) => ({
        chunkId: sha([d.docId, docVersion, i, j].join('|')).slice(0, 24),
        docId: d.docId,
        docVersion,
        heading: s.heading,
        text,
      })),
    );
  });
  const version = sha(chunks.map((c) => c.chunkId).sort().join(',')).slice(0, 16);
  return { version, docs: admitted, chunks, rejected };
}
