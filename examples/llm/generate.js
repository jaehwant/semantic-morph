// Has Claude build the next screen. Uses the official SDK (@anthropic-ai/sdk).
// Auth: the SDK reads the ANTHROPIC_API_KEY env var or the profile saved by `ant auth login`.
import Anthropic from '@anthropic-ai/sdk';
import { systemPrompt, screenSchema, sanitizeSpec, userMessage } from './schema.js';

export const MODEL = process.env.MORPH_MODEL || 'claude-opus-5-5';
// Composing a screen is a short, latency-sensitive task, so start at low effort. Raise it if quality falls short.
export const EFFORT = process.env.MORPH_EFFORT || 'low';

let client;

// Takes a system prompt, output schema and user message, returns one JSON object. The workspace sample uses it too.
export async function callModel({ system, schema, user }) {
  client ??= new Anthropic();
  const response = await client.beta.messages.create({
    model: MODEL,
    max_tokens: 16000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort: EFFORT, format: { type: 'json_schema', schema } },
    system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }],
    messages: [{ role: 'user', content: user }],
  });
  if (response.stop_reason === 'refusal') throw new Error(`Model refused the request (${response.stop_details?.category ?? 'no category'})`);
  if (response.stop_reason === 'max_tokens') throw new Error('Output cut off at max_tokens');
  const block = response.content.find((b) => b.type === 'text');
  if (!block) throw new Error('No text block in the response');
  return { raw: JSON.parse(block.text), usage: response.usage, model: response.model };
}

// variant 'noroles': for comparison runs. The model is not told about roles and the output has none.
export async function generateScreen({ text, current, brief, variant = process.env.MORPH_VARIANT }) {
  client ??= new Anthropic();
  const roles = variant !== 'noroles';
  const response = await client.beta.messages.create({
    model: MODEL,
    max_tokens: 16000,
    // If the safety classifier refuses the request, the server reruns it on another model.
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort: EFFORT, format: { type: 'json_schema', schema: screenSchema({ roles }) } },
    system: [{ type: 'text', text: systemPrompt({ roles }), cache_control: { type: 'ephemeral' } }],
    messages: [{ role: 'user', content: userMessage({ text, current, brief }) }],
  });

  if (response.stop_reason === 'refusal') throw new Error(`Model refused the request (${response.stop_details?.category ?? 'no category'})`);
  if (response.stop_reason === 'max_tokens') throw new Error('Output cut off at max_tokens');
  const block = response.content.find((b) => b.type === 'text');
  if (!block) throw new Error('No text block in the response');

  const raw = JSON.parse(block.text);
  return { spec: sanitizeSpec(raw, { roles }), raw, usage: response.usage, model: response.model };
}

// Turns an error into a user-facing message and HTTP status (most specific type first).
export function explainError(error) {
  if (error instanceof Anthropic.AuthenticationError) return { status: 401, message: 'Authentication failed: check ANTHROPIC_API_KEY or ant auth login.' };
  if (error instanceof Anthropic.RateLimitError) return { status: 429, message: 'Rate limit exceeded: try again shortly.' };
  if (error instanceof Anthropic.BadRequestError) return { status: 400, message: `Bad request: ${error.message}` };
  if (error instanceof Anthropic.APIConnectionError) return { status: 502, message: 'Cannot connect to the Claude API.' };
  if (error instanceof Anthropic.APIError) return { status: error.status ?? 500, message: `API error: ${error.message}` };
  return { status: 500, message: error.message };
}
