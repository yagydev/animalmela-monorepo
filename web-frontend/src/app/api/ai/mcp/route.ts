import { NextRequest, NextResponse } from 'next/server';
import { aiMcpEnabled } from '@/lib/ai/config';
import { mcpDeps } from '@/lib/ai/mcp/tools';
import { handleMessage, PROTOCOL_VERSIONS, rpcError, RPC, type RpcMessage } from '@/lib/ai/mcp/protocol';
import { languageSchema } from '@/modules/ai/contracts';
import { requireAdmin } from '@/lib/auth/guard';
import { checkRateLimit } from '@/lib/rateLimit';

export const dynamic = 'force-dynamic';

const MAX_BODY = 64_000;
const headers = { 'Cache-Control': 'private, no-store' };
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers });
const hostOf = (origin: string) => {
  try {
    return new URL(origin).host;
  } catch {
    return ''; // "null" and other unusable origins are refused
  }
};

/**
 * POST /api/ai/mcp — the Kisaan AI tools over the Model Context Protocol (plan EP-08).
 * Off unless AI_MCP_ENABLED=true; admins only, checked on every request (public access stays off
 * until separately approved). Stateless: no session id, one JSON-RPC message per request, JSON reply.
 */
export async function POST(req: NextRequest) {
  if (!aiMcpEnabled()) return json({ error: 'Not found' }, 404);
  // Browsers send Origin: only this site may call it from a page (DNS-rebinding guard in the spec).
  const origin = req.headers.get('origin');
  if (origin && hostOf(origin) !== req.nextUrl.host) return json({ error: 'Origin not allowed' }, 403);
  const limited = checkRateLimit(req, { prefix: 'ai-mcp', limit: 60, windowMs: 60000 });
  if (limited) return limited;
  const auth = await requireAdmin(req);
  if (!auth.ok) return auth.response;

  const version = req.headers.get('mcp-protocol-version');
  if (version && !PROTOCOL_VERSIONS.includes(version as (typeof PROTOCOL_VERSIONS)[number]))
    return json(rpcError(null, RPC.INVALID_REQUEST, 'Unsupported MCP-Protocol-Version.'), 400);
  if (Number(req.headers.get('content-length')) > MAX_BODY) return json(rpcError(null, RPC.INVALID_REQUEST, 'Request too large.'), 413);
  const text = await req.text();
  if (text.length > MAX_BODY) return json(rpcError(null, RPC.INVALID_REQUEST, 'Request too large.'), 413);
  let msg: unknown;
  try {
    msg = JSON.parse(text);
  } catch {
    return json(rpcError(null, RPC.PARSE, 'Parse error.'), 400);
  }
  if (Array.isArray(msg)) return json(rpcError(null, RPC.INVALID_REQUEST, 'Batches are not supported.'), 400);

  const language = languageSchema.catch('en').parse(req.headers.get('x-kisaan-language') ?? 'en');
  const reply = await handleMessage(msg as RpcMessage, mcpDeps.tools, {
    user: { id: auth.user.id, isAdmin: auth.user.isAdmin },
    language,
    now: new Date(),
    deps: mcpDeps.deps(),
    signal: req.signal,
  });
  // A notification gets 202 with no body (Streamable HTTP).
  if (!reply) return new NextResponse(null, { status: 202, headers });
  return json(reply);
}

/** No server-to-client stream and no sessions in this stateless server. */
export async function GET() {
  return aiMcpEnabled() ? new NextResponse(null, { status: 405, headers: { Allow: 'POST' } }) : json({ error: 'Not found' }, 404);
}
export const DELETE = GET;
