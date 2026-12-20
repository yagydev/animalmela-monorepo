import { BaseRetriever } from '@langchain/core/retrievers';
import { Document, type DocumentInterface } from '@langchain/core/documents';
import type { Reply } from '../../kisaan/respond';

/** Cited evidence carried on each document, so nothing is lost on the way back to a Reply. */
export type EvidenceMeta = { label: string; href: string; source?: string; checked?: string };

/**
 * The knowledge-base search (hybrid lexical + optional vector, lib/ai/knowledge) as a LangChain
 * retriever (plan EP-04: typed retrieval, no extra SDK wrappers). It adds no model call.
 */
export class KisaanRetriever extends BaseRetriever {
  lc_namespace = ['kisaanmela', 'retrievers'];
  constructor(private readonly search: (query: string) => Promise<Reply[]>) {
    super({});
  }
  async _getRelevantDocuments(query: string): Promise<Document<EvidenceMeta>[]> {
    const replies = await this.search(query);
    return replies
      .filter((r) => r.matched)
      .map((r) => new Document<EvidenceMeta>({ pageContent: r.text, metadata: { label: r.label, href: r.href, source: r.source, checked: r.checked } }));
  }
}

export const toReply = (d: DocumentInterface): Reply => {
  const m = d.metadata as EvidenceMeta;
  return { matched: true, text: d.pageContent, label: m.label, href: m.href, source: m.source, checked: m.checked };
};
