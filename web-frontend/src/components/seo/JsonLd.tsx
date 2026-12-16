import { jsonLdString } from '@/lib/seo/site';

/** Server-rendered JSON-LD block. Pass one schema object or an array of them. */
export function JsonLd({ data }: { data: unknown }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(data) }} />;
}
