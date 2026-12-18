import { NextRequest } from 'next/server';
import { z } from 'zod';
import { aiDeps as deps } from '@/lib/ai/deps';
import { aiUser, privateJson } from '@/lib/ai/gate';
import { EMPTY_PROFILE, normalizeProfile, profileSchema } from '@/lib/ai/memory';

export const dynamic = 'force-dynamic';

/** GET /api/ai/profile: the caller's confirmed farm profile (empty, version 0, if none). */
export async function GET(req: NextRequest) {
  const gate = await aiUser(req, 'ai-profile');
  if ('response' in gate) return gate.response;
  const profile = await deps.memory.getProfile(gate.user.id);
  // Profiles saved before a field existed get its default (e.g. no preferred language).
  return privateJson(profile ? normalizeProfile(profile) : { ...EMPTY_PROFILE, version: 0 });
}

const patch = z.object({ profile: profileSchema, version: z.number().int().min(0) }).strict();

/**
 * PATCH /api/ai/profile: replaces the caller's profile with what the farmer entered or confirmed.
 * `version` must be the one last read (409 if it changed meanwhile, e.g. in another tab).
 */
export async function PATCH(req: NextRequest) {
  const gate = await aiUser(req, 'ai-profile');
  if ('response' in gate) return gate.response;
  const parsed = patch.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return privateJson({ error: 'Check the profile fields.' }, 400);
  const { profile, version } = parsed.data;
  const saved = await deps.memory.saveProfile(
    gate.user.id,
    normalizeProfile({ ...profile, crops: Array.from(new Set(profile.crops)) }),
    version,
  );
  return saved ? privateJson(saved) : privateJson({ error: 'Profile changed elsewhere. Reload and try again.' }, 409);
}

/** DELETE /api/ai/profile: removes the caller's profile. Later answers no longer use it (AC-40). */
export async function DELETE(req: NextRequest) {
  const gate = await aiUser(req, 'ai-profile');
  if ('response' in gate) return gate.response;
  await deps.memory.deleteProfile(gate.user.id);
  return privateJson({ deleted: true });
}
