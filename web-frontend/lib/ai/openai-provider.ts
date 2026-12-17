import type { LlmProvider } from '../../src/modules/ai/contracts';

export class OpenAiProvider implements LlmProvider {
  constructor(private readonly apiKey: string, private readonly model: string) {
    if (!apiKey.trim() || !model.trim()) throw new Error('Invalid AI provider configuration');
  }

  async generate(input: Parameters<LlmProvider['generate']>[0]) {
    if (typeof window !== 'undefined') throw new Error('Server-only AI provider');
    const response = await fetch('https://api.openai.com/v1/responses', {
      method: 'POST',
      headers: { Authorization: `Bearer ${this.apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: this.model,
        instructions: input.system,
        input: input.question,
        max_output_tokens: input.maxOutputTokens,
        store: false,
      }),
      signal: AbortSignal.timeout(25000),
    });
    if (!response.ok) throw new Error(`AI provider request failed (${response.status})`);
    const data = await response.json() as {
      status?: string;
      output?: Array<{ type: string; content?: Array<{ type: string; text?: string }> }>;
      usage?: { input_tokens?: number; output_tokens?: number };
    };
    const text = (data.output ?? []).filter(item => item.type === 'message')
      .flatMap(item => item.content ?? []).filter(item => item.type === 'output_text')
      .map(item => item.text ?? '').join('').trim();
    if (data.status !== 'completed' || !text) throw new Error('AI provider returned no complete answer');
    return { text, inputTokens: data.usage?.input_tokens, outputTokens: data.usage?.output_tokens };
  }
}
