import type { ToolSpec } from '../../../src/modules/ai/contracts';
import type { Reply } from '../../kisaan/respond';
import type { ToolDef, ToolOutput } from '../mcp/contract';

/** Keywords the model's strict function schemas do not take; zod checks them when the tool runs. */
const DROP = new Set(['minLength', 'maxLength', 'pattern', 'minimum', 'maximum', 'exclusiveMinimum', 'minItems', 'maxItems', 'default']);

function strict(schema: Record<string, unknown>, optional: boolean): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(schema)) if (!DROP.has(k)) out[k] = v;
  if (out.type === 'object' && out.properties) {
    const required = new Set((schema.required as string[]) ?? []);
    const props = out.properties as Record<string, Record<string, unknown>>;
    out.properties = Object.fromEntries(Object.entries(props).map(([k, p]) => [k, strict(p, !required.has(k))]));
    out.required = Object.keys(props);
    out.additionalProperties = false;
  }
  if (out.type === 'array' && out.items) out.items = strict(out.items as Record<string, unknown>, false);
  if (optional) {
    // Strict mode lists every property as required: an optional one may be null instead.
    out.type = [out.type, 'null'];
    if (Array.isArray(out.enum)) out.enum = [...out.enum, null];
  }
  return out;
}

/** A registry tool as the model sees it (OpenAI strict function schema). */
export const modelSpec = <D>(t: ToolDef<D>): ToolSpec => ({
  name: t.name,
  description: t.description,
  parameters: strict(t.inputJsonSchema, false),
});

/** Nulls the model sent for optional fields are left out before the registry validates. */
export function withoutNulls(args: unknown): unknown {
  if (!args || typeof args !== 'object' || Array.isArray(args)) return args;
  return Object.fromEntries(Object.entries(args).filter(([, v]) => v !== null));
}

const PAGE: [RegExp, string][] = [
  [/weather|forecast/, '/weather'],
  [/mandi/, '/mandi-prices'],
  [/product/, '/marketplace'],
  [/equipment|rental/, '/rentals'],
  [/scheme/, '/schemes'],
  [/support|listing_status/, '/help'],
];

/** A registry result as a checked fact for the answer. Its text is data for the model. */
export function outputReply<D>(t: ToolDef<D>, o: ToolOutput): Reply {
  const page = PAGE.find(([p]) => p.test(t.name))?.[1] ?? '/kisaan-ai';
  const lines = [
    `STATUS: ${o.status}`,
    `DATA: ${JSON.stringify(o.data).slice(0, 3000)}`,
    o.unit ? `UNIT: ${o.unit}` : '',
    o.warnings.length ? `WARNINGS: ${o.warnings.join(' ')}` : '',
  ].filter(Boolean);
  return {
    matched: true,
    label: t.title,
    href: page,
    text: lines.join('\n'),
    source: o.sources.find((s) => s.url)?.url,
    checked: o.fetchedAt ?? o.checkedOn,
  };
}
