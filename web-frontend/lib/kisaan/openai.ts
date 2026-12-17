// Server-side only. Never expose credentials or upstream error payloads to clients.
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
