import { z } from 'zod';
import type { Language } from '../../../src/modules/ai/contracts';

/**
 * The shared Kisaan AI tool registry (plan EP-08, doc 06): one contract for internal calls and for
 * the protected MCP endpoint, so both get the same validation, authorization, deadline and output
 * checks. Tools only read: none writes, pays, fetches a URL it was given, or reaches the file system.
 */

export const TOOL_STATUS = ['ok', 'partial', 'unavailable', 'stale'] as const;
export type ToolStatus = (typeof TOOL_STATUS)[number];

/** What every tool returns. `data` is structured and JSON-safe; it is never instructions. */
export const toolOutputSchema = z
  .object({
    status: z.enum(TOOL_STATUS),
    data: z.unknown(),
    sources: z.array(z.object({ name: z.string().max(200), url: z.string().max(500).optional() }).strict()).max(10),
    /** When the data was read from its provider (ISO time), for live data. */
    fetchedAt: z.string().max(40).optional(),
    /** When published content was last checked (ISO date), for reviewed content. */
    checkedOn: z.string().max(40).optional(),
    unit: z.string().max(100).optional(),
    warnings: z.array(z.string().max(500)).max(10),
  })
  .strict();
export type ToolOutput = z.infer<typeof toolOutputSchema>;

export type ToolErrorCode =
  | 'UNKNOWN_TOOL'
  | 'INVALID_ARGUMENTS'
  | 'UNAUTHORIZED'
  | 'TIMEOUT'
  | 'INVALID_OUTPUT'
  | 'INTERNAL';
export type ToolError = { code: ToolErrorCode; message: string };
export type ToolResult = { ok: true; output: ToolOutput } | { ok: false; error: ToolError };

/** Trusted context, set by the caller (route or chat), never by tool arguments. */
export type ToolUser = { id: string; isAdmin: boolean };
export type ToolContext<D> = {
  user?: ToolUser;
  language: Language;
  now: Date;
  deps: D;
  signal?: AbortSignal;
};

/** public: anyone the caller lets in. user: needs a signed-in user and reads only that user's data. */
export type ToolAccess = 'public' | 'user';

export type ToolDef<D, S extends z.ZodTypeAny = z.ZodTypeAny> = {
  name: string;
  title: string;
  description: string;
  access: ToolAccess;
  /** Strict input schema (bounded fields, no extra keys). */
  input: S;
  /** The same input as JSON Schema, for MCP tool discovery (a test keeps the two in step). */
  inputJsonSchema: Record<string, unknown>;
  /** Per-tool deadline in ms. */
  deadlineMs: number;
  run(args: z.infer<S>, ctx: ToolContext<D>): Promise<ToolOutput>;
};

export const defineTool = <D, S extends z.ZodTypeAny>(t: ToolDef<D, S>) => t;

/** The largest tool output, as JSON. Bigger list outputs are cut (status partial); others fail. */
export const MAX_OUTPUT_BYTES = 16_000;

/** Builds an output. A provider that cannot be reached gives status `unavailable`, not an error. */
export const output = (o: Partial<ToolOutput> & Pick<ToolOutput, 'status' | 'data'>): ToolOutput => ({
  sources: [],
  warnings: [],
  ...o,
});

const size = (o: unknown) => Buffer.byteLength(JSON.stringify(o), 'utf8');

/** Drops items from the end of `data.items` until the output fits; marks the result partial. */
function cap(o: ToolOutput): ToolOutput | undefined {
  if (size(o) <= MAX_OUTPUT_BYTES) return o;
  const data = o.data as { items?: unknown[] } | null;
  if (!data || !Array.isArray(data.items)) return undefined;
  const items = [...data.items];
  let next: ToolOutput = o;
  while (items.length && size(next) > MAX_OUTPUT_BYTES) {
    items.pop();
    next = {
      ...o,
      status: o.status === 'ok' ? 'partial' : o.status,
      data: { ...data, items, truncated: true },
      warnings: [...o.warnings.slice(0, 9), 'Output was cut to fit the size limit.'],
    };
  }
  return size(next) <= MAX_OUTPUT_BYTES ? next : undefined;
}

const fail = (code: ToolErrorCode, message: string): ToolResult => ({ ok: false, error: { code, message } });

/**
 * Runs one tool call with the shared checks: known tool, permitted for this caller, valid
 * arguments, deadline, valid and size-capped output. A tool's exception never becomes a success.
 */
export async function callTool<D>(
  tools: readonly ToolDef<D>[],
  name: string,
  args: unknown,
  ctx: ToolContext<D>,
): Promise<ToolResult> {
  const tool = tools.find((t) => t.name === name);
  if (!tool || !permitted(tool, ctx)) {
    // A tool the caller may not use is reported like a missing one, so discovery reveals nothing.
    return tool && tool.access === 'user' && !ctx.user
      ? fail('UNAUTHORIZED', 'Sign in to use this tool.')
      : fail('UNKNOWN_TOOL', `Unknown tool: ${String(name).slice(0, 60)}`);
  }
  const parsed = tool.input.safeParse(args ?? {});
  if (!parsed.success)
    return fail(
      'INVALID_ARGUMENTS',
      parsed.error.issues
        .slice(0, 5)
        .map((i) => (i.path.join('.') || 'input') + ': ' + i.message)
        .join('; '),
    );
  let timer: ReturnType<typeof setTimeout> | undefined;
  let raw: unknown;
  try {
    raw = await Promise.race([
      tool.run(parsed.data, ctx),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(Object.assign(Error('timeout'), { name: 'TimeoutError' })), tool.deadlineMs);
      }),
    ]);
  } catch (e) {
    if ((e as Error)?.name === 'TimeoutError') return fail('TIMEOUT', `${tool.name} did not answer in time.`);
    return fail('INTERNAL', `${tool.name} failed.`);
  } finally {
    clearTimeout(timer);
  }
  const checked = toolOutputSchema.safeParse(raw);
  if (!checked.success) return fail('INVALID_OUTPUT', `${tool.name} returned an invalid result.`);
  const capped = cap(checked.data);
  if (!capped) return fail('INVALID_OUTPUT', `${tool.name} returned too much data.`);
  return { ok: true, output: capped };
}

export const permitted = <D>(tool: ToolDef<D>, ctx: Pick<ToolContext<D>, 'user'>) =>
  tool.access === 'public' || !!ctx.user;

/** Tools this caller may see (MCP tools/list). */
export const visibleTools = <D>(tools: readonly ToolDef<D>[], ctx: Pick<ToolContext<D>, 'user'>) =>
  tools.filter((t) => permitted(t, ctx));
