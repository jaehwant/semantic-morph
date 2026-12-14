// Mock AI agent: takes what the user said and the current screen, returns the "next screen spec (DSL)".
// In a real service, just replace this function with an LLM call (see the README on connecting a real AI).

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const FAQ = [
  { q: '배송은 언제 와요?', hint: '출발·도착 예정일' },
  { q: '환불하고 싶어요', hint: '반품·취소 절차' },
  { q: '비밀번호를 잊어버렸어요', hint: '계정 복구' },
];

const ANSWERS = [
  {
    match: /배송|언제|도착/,
    text: '보통 결제 후 1~2일 안에 출발하고, 출발 후 1~3일이면 도착해요. 지금 배송 중인 주문은 "무선 이어폰" 1건이고 12월 4일 도착 예정이에요.',
    followups: ['주문 내역 보여줘', '환불하고 싶어요', '홈으로'],
  },
  {
    match: /환불|반품|취소/,
    text: '받으신 날부터 7일 안에 환불을 신청할 수 있어요. 주문·배송 화면에서 해당 주문을 고르고 "환불 신청"을 누르면 회수 기사님이 방문해요.',
    followups: ['주문 내역 보여줘', '배송은 언제 와요?', '홈으로'],
  },
  {
    match: /비밀번호|로그인|계정 복구/,
    text: '로그인 화면의 "비밀번호 찾기"에서 가입한 이메일로 재설정 링크를 받을 수 있어요. 링크는 30분 동안 유효해요.',
    followups: ['내 계정', '홈으로'],
  },
];

const home = () => ({
  id: 'home',
  transition: 'back',
  blocks: [
    { type: 'Hero', role: 'header', props: { title: '무엇을 도와드릴까요?', subtitle: '말로 하거나 아래에서 고르세요. 화면이 대화에 맞춰 바뀝니다.' } },
    { type: 'Input', role: 'primaryInput', props: { placeholder: '예: 배송 언제 와요?', autofocus: true } },
    {
      type: 'Grid',
      children: [
        { type: 'Card', role: 'nav-qna', props: { icon: '💬', title: 'Q&A', body: '궁금한 점을 물어보세요', say: 'Q&A' } },
        { type: 'Card', role: 'nav-orders', props: { icon: '📦', title: '주문·배송', body: '최근 주문 확인', say: '주문 내역 보여줘' } },
        { type: 'Card', role: 'nav-account', props: { icon: '👤', title: '내 계정', body: '정보와 설정', say: '내 계정' } },
      ],
    },
  ],
});

// The Q&A card (nav-qna) "grows" into this screen's header.
const qna = () => ({
  id: 'qna',
  transition: 'drill',
  blocks: [
    { type: 'Hero', role: 'nav-qna', props: { title: '💬 Q&A', subtitle: '자주 묻는 질문을 고르거나 직접 물어보세요.' } },
    { type: 'Input', role: 'primaryInput', props: { placeholder: '질문을 입력하세요', button: '질문', autofocus: true } },
    { type: 'Grid', children: FAQ.map((f, i) => ({ type: 'Card', role: `faq-${i}`, props: { title: f.q, body: f.hint, say: f.q } })) },
    { type: 'Chips', role: 'followups', props: { items: ['홈으로'] } },
  ],
});

// Give the same role so the picked FAQ card morphs into the question bubble.
const answer = (text) => {
  const faqIndex = FAQ.findIndex((f) => f.q === text);
  const found = ANSWERS.find((a) => a.match.test(text));
  return {
    id: 'answer',
    transition: 'expand',
    blocks: [
      { type: 'Hero', role: 'nav-qna', props: { title: '💬 Q&A' } },
      { type: 'Bubble', role: faqIndex >= 0 ? `faq-${faqIndex}` : 'userQuery', props: { text } },
      {
        type: 'Answer',
        role: 'answer',
        props: {
          text: found?.text ??
            `"${text}"에 대한 예시 답변이에요. 실제 서비스라면 여기에 AI 답변이 들어가고, AI가 답변에 맞춰 다음 화면에 올 카드·버튼·입력창도 함께 정합니다.`,
        },
      },
      { type: 'Chips', role: 'followups', props: { items: found?.followups ?? ['Q&A', '홈으로'] } },
      { type: 'Input', role: 'primaryInput', props: { placeholder: '이어서 물어보세요', autofocus: true } },
    ],
  };
};

const orders = () => ({
  id: 'orders',
  transition: 'drill',
  blocks: [
    { type: 'Hero', role: 'nav-orders', props: { title: '📦 주문·배송', subtitle: '최근 30일 주문이에요. (예시 데이터)' } },
    {
      type: 'List',
      role: 'mainList',
      props: {
        items: [
          { label: '무선 이어폰', meta: '배송 중 · 12/04 도착 예정' },
          { label: '노트북 거치대', meta: '주문 접수 · 11/30' },
          { label: 'USB-C 케이블 2개', meta: '배송 완료 · 11/28' },
        ],
      },
    },
    { type: 'Chips', role: 'followups', props: { items: ['배송은 언제 와요?', '환불하고 싶어요', '홈으로'] } },
    { type: 'Input', role: 'primaryInput', props: { placeholder: '주문에 대해 물어보세요' } },
  ],
});

const account = () => ({
  id: 'account',
  transition: 'drill',
  blocks: [
    { type: 'Hero', role: 'nav-account', props: { title: '👤 내 계정', subtitle: '예시 데이터예요.' } },
    {
      type: 'List',
      role: 'mainList',
      props: {
        items: [
          { label: '이름', meta: '예시 사용자' },
          { label: '등급', meta: '골드' },
          { label: '알림', meta: '켜짐' },
        ],
      },
    },
    { type: 'Chips', role: 'followups', props: { items: ['비밀번호를 잊어버렸어요', '홈으로'] } },
    { type: 'Input', role: 'primaryInput', props: { placeholder: '계정에 대해 물어보세요' } },
  ],
});

export async function respond(text, current, { delay = 0 } = {}) {
  await wait(delay); // simulate AI response delay
  const t = text.trim().toLowerCase();
  if (/^(홈|처음|메인|home)|홈으로/.test(t)) return home();
  if (/^(q&a|qna|faq|질문|문의)$/.test(t)) return qna();
  if (/주문 ?내역|^주문/.test(t)) return orders();
  if (/^(내 )?계정$|설정/.test(t)) return account();
  return answer(text.trim());
}
