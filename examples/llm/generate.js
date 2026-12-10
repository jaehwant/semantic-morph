// Claude에게 다음 화면을 만들게 한다. 공식 SDK(@anthropic-ai/sdk)를 쓴다.
// 인증: ANTHROPIC_API_KEY 환경 변수, 또는 `ant auth login`으로 저장한 프로필을 SDK가 알아서 읽는다.
import Anthropic from '@anthropic-ai/sdk';
import { systemPrompt, screenSchema, sanitizeSpec, userMessage } from './schema.js';

export const MODEL = process.env.MORPH_MODEL || 'claude-opus-5-5';
// 화면 구성은 대기 시간이 중요한 짧은 작업이라 낮은 effort에서 시작한다. 품질이 모자라면 올린다.
export const EFFORT = process.env.MORPH_EFFORT || 'low';

let client;

// 시스템 프롬프트, 출력 스키마, 사용자 메시지를 받아 JSON 한 덩이를 돌려준다. 다른 샘플(업무 홈)도 이 함수를 쓴다.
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
  if (response.stop_reason === 'refusal') throw new Error(`모델이 요청을 거절함 (${response.stop_details?.category ?? '분류 없음'})`);
  if (response.stop_reason === 'max_tokens') throw new Error('출력이 max_tokens에서 잘림');
  const block = response.content.find((b) => b.type === 'text');
  if (!block) throw new Error('응답에 텍스트 블록이 없음');
  return { raw: JSON.parse(block.text), usage: response.usage, model: response.model };
}

// variant 'noroles': 비교 실험용. 모델에게 role 개념을 알려 주지 않고, 출력에도 role이 없다.
export async function generateScreen({ text, current, brief, variant = process.env.MORPH_VARIANT }) {
  client ??= new Anthropic();
  const roles = variant !== 'noroles';
  const response = await client.beta.messages.create({
    model: MODEL,
    max_tokens: 16000,
    // 안전 분류기가 요청을 거절하면 서버가 다른 모델로 같은 요청을 다시 실행한다.
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort: EFFORT, format: { type: 'json_schema', schema: screenSchema({ roles }) } },
    system: [{ type: 'text', text: systemPrompt({ roles }), cache_control: { type: 'ephemeral' } }],
    messages: [{ role: 'user', content: userMessage({ text, current, brief }) }],
  });

  if (response.stop_reason === 'refusal') throw new Error(`모델이 요청을 거절함 (${response.stop_details?.category ?? '분류 없음'})`);
  if (response.stop_reason === 'max_tokens') throw new Error('출력이 max_tokens에서 잘림');
  const block = response.content.find((b) => b.type === 'text');
  if (!block) throw new Error('응답에 텍스트 블록이 없음');

  const raw = JSON.parse(block.text);
  return { spec: sanitizeSpec(raw, { roles }), raw, usage: response.usage, model: response.model };
}

// 오류를 사용자에게 보여 줄 문장과 HTTP 상태로 바꾼다 (구체적인 종류부터 확인).
export function explainError(error) {
  if (error instanceof Anthropic.AuthenticationError) return { status: 401, message: '인증 실패: ANTHROPIC_API_KEY 또는 ant auth login 을 확인하세요.' };
  if (error instanceof Anthropic.RateLimitError) return { status: 429, message: '요청 한도 초과: 잠시 뒤 다시 시도하세요.' };
  if (error instanceof Anthropic.BadRequestError) return { status: 400, message: `요청 형식 오류: ${error.message}` };
  if (error instanceof Anthropic.APIConnectionError) return { status: 502, message: 'Claude API에 연결할 수 없습니다.' };
  if (error instanceof Anthropic.APIError) return { status: error.status ?? 500, message: `API 오류: ${error.message}` };
  return { status: 500, message: error.message };
}
