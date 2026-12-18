// Server-side only. Never expose credentials or upstream error payloads to clients.
import type { Embedder, LlmProvider } from '../../src/modules/ai/contracts';
import { sseEvents } from '../../src/modules/ai/sse';
export function openAIConfigured() {
  return Boolean(process.env.OPENAI_API_KEY?.trim());
}

export async function openAIText(
  instructions: string,
  input: string | { jpeg: string },
  maxTokens = 80,
): Promise<string> {
  const key = process.env.OPENAI_API_KEY?.trim();
  if (!key) throw Error('OpenAI unavailable');
  const content =
    typeof input === 'string'
      ? input
      : [
          { type: 'input_text', text: 'Classify the visible signs in this photo.' },
          { type: 'input_image', image_url: 'data:image/jpeg;base64,' + input.jpeg, detail: 'auto' },
        ];
  const response = await fetch('https://api.openai.com/v1/responses', {
    method: 'POST',
    cache: 'no-store',
    signal: AbortSignal.timeout(12000),
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
    body: JSON.stringify({
      model: 'gpt-4.1-mini',
      store: false,
      max_output_tokens: maxTokens,
      instructions,
      input: [{ role: 'user', content }],
    }),
  });
  if (!response.ok) throw Error('OpenAI request failed');
  const data = await response.json();
  if (data.status === 'completed' && Array.isArray(data.output)) {
    for (const item of data.output) {
      if (item?.type !== 'message' || !Array.isArray(item.content)) continue;
      for (const part of item.content) {
        if (part?.type === 'output_text' && typeof part.text === 'string' && part.text.trim())
          return part.text.trim();
      }
    }
  }
  throw Error('No complete OpenAI answer');
}

/**
 * Streaming text from the OpenAI Responses API, as the provider behind /api/ai/chat.
 * Yields text deltas, then one usage event. Throws on HTTP errors, failed or empty responses.
 */
export function openAIProvider(
  model: string,
  key = process.env.OPENAI_API_KEY?.trim(),
  voice: { transcribe: string; tts: string } = { transcribe: 'gpt-4o-mini-transcribe', tts: 'gpt-4o-mini-tts' },
): LlmProvider {
  const timed = async <T>(ms: number, signal: AbortSignal | undefined, run: (s: AbortSignal) => Promise<T>) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), ms);
    const cancel = () => controller.abort();
    signal?.addEventListener('abort', cancel, { once: true });
    try {
      return await run(controller.signal);
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', cancel);
    }
  };
  return {
    async transcribe({ audio, mime, language, signal }) {
      if (!key) throw Error('OpenAI unavailable');
      return timed(30000, signal, async (s) => {
        const form = new FormData();
        const ext = mime.split('/')[1]?.replace('mpeg', 'mp3').replace('x-wav', 'wav') || 'webm';
        form.append('file', new Blob([new Uint8Array(audio)], { type: mime }), 'recording.' + ext);
        form.append('model', voice.transcribe);
        form.append('language', language);
        form.append('response_format', 'json');
        const response = await fetch('https://api.openai.com/v1/audio/transcriptions', {
          method: 'POST',
          cache: 'no-store',
          signal: s,
          headers: { Authorization: 'Bearer ' + key },
          body: form,
        });
        if (!response.ok) throw Error('OpenAI transcription failed');
        const data = (await response.json()) as { text?: unknown; usage?: { total_tokens?: number } };
        if (typeof data.text !== 'string') throw Error('No transcript');
        return { text: data.text, tokens: data.usage?.total_tokens ?? 0 };
      });
    },
    async speak({ text, voice: speaker, signal }) {
      if (!key) throw Error('OpenAI unavailable');
      return timed(30000, signal, async (s) => {
        const response = await fetch('https://api.openai.com/v1/audio/speech', {
          method: 'POST',
          cache: 'no-store',
          signal: s,
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
          body: JSON.stringify({ model: voice.tts, voice: speaker, input: text, response_format: 'mp3' }),
        });
        if (!response.ok) throw Error('OpenAI speech failed');
        const audio = Buffer.from(await response.arrayBuffer());
        if (!audio.length) throw Error('No audio');
        // The speech endpoint reports no usage; count about one token per four characters.
        return { audio, tokens: Math.ceil(text.length / 4) };
      });
    },
    async chooseTools({ system, user, tools, maxCalls, signal }) {
      if (!key) throw Error('OpenAI unavailable');
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 15000);
      const cancel = () => controller.abort();
      signal?.addEventListener('abort', cancel, { once: true });
      try {
        const response = await fetch('https://api.openai.com/v1/responses', {
          method: 'POST',
          cache: 'no-store',
          signal: controller.signal,
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
          body: JSON.stringify({
            model,
            store: false,
            max_output_tokens: 200,
            instructions: system,
            input: [{ role: 'user', content: user }],
            tools: tools.map((t) => ({ type: 'function', strict: true, ...t })),
            tool_choice: 'auto',
            parallel_tool_calls: true,
          }),
        });
        if (!response.ok) throw Error('OpenAI request failed');
        const data = (await response.json()) as {
          output?: { type?: string; name?: unknown; arguments?: unknown }[];
          usage?: { input_tokens?: number; output_tokens?: number };
        };
        const calls = (data.output ?? [])
          .filter((o) => o.type === 'function_call' && typeof o.name === 'string' && typeof o.arguments === 'string')
          .slice(0, maxCalls)
          .map((o) => ({ name: o.name as string, arguments: o.arguments as string }));
        return {
          calls,
          inputTokens: data.usage?.input_tokens ?? 0,
          outputTokens: data.usage?.output_tokens ?? 0,
        };
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener('abort', cancel);
      }
    },
    async inspectImage({ system, user, jpeg, schema, maxOutputTokens, signal }) {
      if (!key) throw Error('OpenAI unavailable');
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 20000);
      const cancel = () => controller.abort();
      signal?.addEventListener('abort', cancel, { once: true });
      try {
        const response = await fetch('https://api.openai.com/v1/responses', {
          method: 'POST',
          cache: 'no-store',
          signal: controller.signal,
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
          body: JSON.stringify({
            model,
            store: false,
            max_output_tokens: maxOutputTokens,
            instructions: system,
            input: [
              {
                role: 'user',
                content: [
                  { type: 'input_text', text: user },
                  { type: 'input_image', image_url: 'data:image/jpeg;base64,' + jpeg, detail: 'low' },
                ],
              },
            ],
            text: { format: { type: 'json_schema', name: 'photo_check', strict: true, schema } },
          }),
        });
        if (!response.ok) throw Error('OpenAI request failed');
        const data = (await response.json()) as {
          status?: string;
          output?: { type?: string; content?: { type?: string; text?: unknown }[] }[];
          usage?: { input_tokens?: number; output_tokens?: number };
        };
        const text = (data.output ?? [])
          .flatMap((o) => (o.type === 'message' ? o.content ?? [] : []))
          .find((c) => c.type === 'output_text' && typeof c.text === 'string')?.text as string | undefined;
        if (data.status !== 'completed' || !text) throw Error('No complete OpenAI answer');
        return { json: text, inputTokens: data.usage?.input_tokens ?? 0, outputTokens: data.usage?.output_tokens ?? 0 };
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener('abort', cancel);
      }
    },
    async *stream({ system, user, maxOutputTokens, signal }) {
      if (!key) throw Error('OpenAI unavailable');
      // Stop on a 30 s timeout or when the visitor leaves (combined by hand: AbortSignal.any is not typed here).
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 30000);
      const cancel = () => controller.abort();
      signal?.addEventListener('abort', cancel, { once: true });
      try {
        const response = await fetch('https://api.openai.com/v1/responses', {
          method: 'POST',
          cache: 'no-store',
          signal: controller.signal,
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
          body: JSON.stringify({
            model,
            store: false,
            stream: true,
            max_output_tokens: maxOutputTokens,
            instructions: system,
            input: [{ role: 'user', content: user }],
          }),
        });
        if (!response.ok || !response.body) throw Error('OpenAI request failed');
        let sent = false;
        for await (const event of sseEvents(response.body)) {
          if (event.type === 'response.output_text.delta' && typeof event.delta === 'string') {
            sent = true;
            yield { type: 'delta', text: event.delta };
          } else if (event.type === 'response.completed' || event.type === 'response.incomplete') {
            const usage = (event.response as { usage?: { input_tokens?: number; output_tokens?: number } })?.usage;
            if (!sent) throw Error('No OpenAI answer');
            yield { type: 'usage', inputTokens: usage?.input_tokens ?? 0, outputTokens: usage?.output_tokens ?? 0 };
            return;
          } else if (event.type === 'response.failed' || event.type === 'error') {
            throw Error('OpenAI response failed');
          }
        }
        throw Error('OpenAI stream ended early');
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener('abort', cancel);
      }
    },
  };
}

/** Embeddings from the OpenAI embeddings API, in batches of 64 texts. */
export function openAIEmbedder(model: string, dimensions: number, key = process.env.OPENAI_API_KEY?.trim()): Embedder {
  return {
    async embed(texts, signal) {
      if (!key) throw Error('OpenAI unavailable');
      const vectors: number[][] = [];
      let tokens = 0;
      for (let i = 0; i < texts.length; i += 64) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 30000);
        const cancel = () => controller.abort();
        signal?.addEventListener('abort', cancel, { once: true });
        try {
          const response = await fetch('https://api.openai.com/v1/embeddings', {
            method: 'POST',
            cache: 'no-store',
            signal: controller.signal,
            headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
            body: JSON.stringify({ model, dimensions, input: texts.slice(i, i + 64) }),
          });
          if (!response.ok) throw Error('OpenAI embeddings failed');
          const data = (await response.json()) as {
            data?: { index: number; embedding: number[] }[];
            usage?: { total_tokens?: number };
          };
          const batch = (data.data ?? []).sort((a, b) => a.index - b.index).map((d) => d.embedding);
          if (batch.length !== Math.min(64, texts.length - i) || batch.some((v) => v.length !== dimensions))
            throw Error('Unexpected embeddings');
          vectors.push(...batch);
          tokens += data.usage?.total_tokens ?? 0;
        } finally {
          clearTimeout(timer);
          signal?.removeEventListener('abort', cancel);
        }
      }
      return { vectors, tokens };
    },
  };
}
