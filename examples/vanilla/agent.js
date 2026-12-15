// Mock AI agent: takes what the user said and the current screen, returns the "next screen spec (DSL)".
// In a real service, just replace this function with an LLM call (see the README on connecting a real AI).
// The screens are written in English and in Korean; what the person says is understood in both.
import { lang as pageLang } from '../shared/i18n.js';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const TEXT = {
  en: {
    home: 'Home', orders: 'Show my orders', account: 'My account',
    faq: [
      { q: 'When will my order arrive?', hint: 'Shipping and arrival dates' },
      { q: 'I want a refund', hint: 'Returns and cancellations' },
      { q: 'I forgot my password', hint: 'Account recovery' },
    ],
    answers: [
      'Orders usually ship within 1–2 days of payment and arrive 1–3 days after that. You have one order on its way, "Wireless earbuds", due on December 4.',
      'You can ask for a refund within 7 days of delivery. Pick the order on the orders screen and press "Request a refund"; a courier comes to collect it.',
      'On the sign-in screen, "Forgot password" sends a reset link to the email you signed up with. The link works for 30 minutes.',
    ],
    fallback: (text) => `A sample answer to "${text}". In a real service the AI's answer goes here, and the AI also decides which cards, buttons and inputs the next screen needs.`,
    homeTitle: 'How can we help?', homeSub: 'Say it, or pick below. The screen changes to fit the conversation.', homeAsk: 'e.g. When will my order arrive?',
    qnaBody: 'Ask anything', ordersTitle: 'Orders & shipping', ordersBody: 'Check recent orders', accountTitle: 'My account', accountBody: 'Details and settings',
    qnaSub: 'Pick a common question, or ask your own.', qnaAsk: 'Type your question', qnaButton: 'Ask', more: 'Ask a follow-up',
    ordersSub: 'Your orders from the last 30 days. (sample data)',
    orderItems: [
      { label: 'Wireless earbuds', meta: 'On its way · due Dec 4' },
      { label: 'Laptop stand', meta: 'Order received · Nov 30' },
      { label: 'USB-C cable ×2', meta: 'Delivered · Nov 28' },
    ],
    ordersAsk: 'Ask about an order', accountSub: 'Sample data.',
    accountItems: [{ label: 'Name', meta: 'Sample user' }, { label: 'Tier', meta: 'Gold' }, { label: 'Notifications', meta: 'On' }],
    accountAsk: 'Ask about your account',
  },
  ko: {
    home: '홈으로', orders: '주문 내역 보여줘', account: '내 계정',
    faq: [
      { q: '배송은 언제 와요?', hint: '출발·도착 예정일' },
      { q: '환불하고 싶어요', hint: '반품·취소 절차' },
      { q: '비밀번호를 잊어버렸어요', hint: '계정 복구' },
    ],
    answers: [
      '보통 결제 후 1~2일 안에 출발하고, 출발 후 1~3일이면 도착해요. 지금 배송 중인 주문은 "무선 이어폰" 1건이고 12월 4일 도착 예정이에요.',
      '받으신 날부터 7일 안에 환불을 신청할 수 있어요. 주문·배송 화면에서 해당 주문을 고르고 "환불 신청"을 누르면 회수 기사님이 방문해요.',
      '로그인 화면의 "비밀번호 찾기"에서 가입한 이메일로 재설정 링크를 받을 수 있어요. 링크는 30분 동안 유효해요.',
    ],
    fallback: (text) => `"${text}"에 대한 예시 답변이에요. 실제 서비스라면 여기에 AI 답변이 들어가고, AI가 답변에 맞춰 다음 화면에 올 카드·버튼·입력창도 함께 정합니다.`,
    homeTitle: '무엇을 도와드릴까요?', homeSub: '말로 하거나 아래에서 고르세요. 화면이 대화에 맞춰 바뀝니다.', homeAsk: '예: 배송 언제 와요?',
    qnaBody: '궁금한 점을 물어보세요', ordersTitle: '주문·배송', ordersBody: '최근 주문 확인', accountTitle: '내 계정', accountBody: '정보와 설정',
    qnaSub: '자주 묻는 질문을 고르거나 직접 물어보세요.', qnaAsk: '질문을 입력하세요', qnaButton: '질문', more: '이어서 물어보세요',
    ordersSub: '최근 30일 주문이에요. (예시 데이터)',
    orderItems: [
      { label: '무선 이어폰', meta: '배송 중 · 12/04 도착 예정' },
      { label: '노트북 거치대', meta: '주문 접수 · 11/30' },
      { label: 'USB-C 케이블 2개', meta: '배송 완료 · 11/28' },
    ],
    ordersAsk: '주문에 대해 물어보세요', accountSub: '예시 데이터예요.',
    accountItems: [{ label: '이름', meta: '예시 사용자' }, { label: '등급', meta: '골드' }, { label: '알림', meta: '켜짐' }],
    accountAsk: '계정에 대해 물어보세요',
  },
};
// What the person can say in each language, for the page and the tests.
export const says = (lang = pageLang) => { const T = TEXT[lang]; return { home: T.home, qna: 'Q&A', orders: T.orders, account: T.account, faq: T.faq.map((f) => f.q) }; };

// Topic of a question, in either language. The index is the answer's and the FAQ's.
const TOPICS = [/배송|언제|도착|arriv|shipping|deliver|\bwhen\b/i, /환불|반품|취소|refund|return|cancel/i, /비밀번호|로그인|계정 복구|password|sign.?in|log.?in/i];
const followups = (T) => [[T.orders, T.faq[1].q, T.home], [T.orders, T.faq[0].q, T.home], [T.account, T.home]];

const home = (T) => ({
  id: 'home',
  transition: 'back',
  blocks: [
    { type: 'Hero', role: 'header', props: { title: T.homeTitle, subtitle: T.homeSub } },
    { type: 'Input', role: 'primaryInput', props: { placeholder: T.homeAsk, autofocus: true } },
    {
      type: 'Grid',
      children: [
        { type: 'Card', role: 'nav-qna', props: { icon: '💬', title: 'Q&A', body: T.qnaBody, say: 'Q&A' } },
        { type: 'Card', role: 'nav-orders', props: { icon: '📦', title: T.ordersTitle, body: T.ordersBody, say: T.orders } },
        { type: 'Card', role: 'nav-account', props: { icon: '👤', title: T.accountTitle, body: T.accountBody, say: T.account } },
      ],
    },
  ],
});

// The Q&A card (nav-qna) "grows" into this screen's header.
const qna = (T) => ({
  id: 'qna',
  transition: 'drill',
  blocks: [
    { type: 'Hero', role: 'nav-qna', props: { title: '💬 Q&A', subtitle: T.qnaSub } },
    { type: 'Input', role: 'primaryInput', props: { placeholder: T.qnaAsk, button: T.qnaButton, autofocus: true } },
    { type: 'Grid', children: T.faq.map((f, i) => ({ type: 'Card', role: `faq-${i}`, props: { title: f.q, body: f.hint, say: f.q } })) },
    { type: 'Chips', role: 'followups', props: { items: [T.home] } },
  ],
});

// Give the same role so the picked FAQ card morphs into the question bubble.
const answer = (T, text) => {
  const faqIndex = T.faq.findIndex((f) => f.q === text);
  const topic = TOPICS.findIndex((re) => re.test(text));
  return {
    id: 'answer',
    transition: 'expand',
    blocks: [
      { type: 'Hero', role: 'nav-qna', props: { title: '💬 Q&A' } },
      { type: 'Bubble', role: faqIndex >= 0 ? `faq-${faqIndex}` : 'userQuery', props: { text } },
      { type: 'Answer', role: 'answer', props: { text: topic >= 0 ? T.answers[topic] : T.fallback(text) } },
      { type: 'Chips', role: 'followups', props: { items: topic >= 0 ? followups(T)[topic] : ['Q&A', T.home] } },
      { type: 'Input', role: 'primaryInput', props: { placeholder: T.more, autofocus: true } },
    ],
  };
};

const orders = (T) => ({
  id: 'orders',
  transition: 'drill',
  blocks: [
    { type: 'Hero', role: 'nav-orders', props: { title: `📦 ${T.ordersTitle}`, subtitle: T.ordersSub } },
    { type: 'List', role: 'mainList', props: { items: T.orderItems } },
    { type: 'Chips', role: 'followups', props: { items: [T.faq[0].q, T.faq[1].q, T.home] } },
    { type: 'Input', role: 'primaryInput', props: { placeholder: T.ordersAsk } },
  ],
});

const account = (T) => ({
  id: 'account',
  transition: 'drill',
  blocks: [
    { type: 'Hero', role: 'nav-account', props: { title: `👤 ${T.accountTitle}`, subtitle: T.accountSub } },
    { type: 'List', role: 'mainList', props: { items: T.accountItems } },
    { type: 'Chips', role: 'followups', props: { items: [T.faq[2].q, T.home] } },
    { type: 'Input', role: 'primaryInput', props: { placeholder: T.accountAsk } },
  ],
});

export async function respond(text, current, { delay = 0, lang = pageLang } = {}) {
  await wait(delay); // simulate AI response delay
  const T = TEXT[lang] ?? TEXT.en;
  const t = text.trim().toLowerCase();
  if (/^(홈|처음|메인|home|start over)$|홈으로|back to home/.test(t)) return home(T);
  if (/^(q&a|qna|faq|질문|문의|questions?)$/.test(t)) return qna(T);
  if (/주문 ?내역|^주문|my orders|^orders?$/.test(t)) return orders(T);
  if (/^(내 )?계정$|설정|^(my )?account$|settings/.test(t)) return account(T);
  return answer(T, text.trim());
}
