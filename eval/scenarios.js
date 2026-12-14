// Eval scenarios: 3 domains × 2 languages. At each step a real model builds the next screen.
// A step is either what the user says (a string) or { press }, which picks a pressable element on the current screen.
//   { press: 0 } first card/chip,  { press: -1 } last card/chip (usually go back)
export const SCENARIOS = [
  {
    id: 'support-ko', domain: 'support', lang: 'ko',
    brief: '온라인 쇼핑몰의 고객 지원 화면. 주문, 배송, 환불, 계정 문의를 다룬다.',
    steps: ['홈', { press: 0 }, { press: 1 }, '환불은 며칠 걸려요?', { press: 0 }, { press: -1 }, '비밀번호를 바꾸고 싶어요', { press: 0 }, { press: -1 }],
  },
  {
    id: 'support-en', domain: 'support', lang: 'en',
    brief: 'Customer support for a subscription software product: billing, plans, account access, bug reports.',
    steps: ['home', { press: 0 }, { press: 0 }, 'Can I get a refund for last month?', { press: 1 }, { press: -1 }, 'I was charged twice', { press: 0 }, { press: -1 }],
  },
  {
    id: 'shop-ko', domain: 'shopping', lang: 'ko',
    brief: '캠핑 용품 쇼핑 앱. 상품 탐색, 비교, 장바구니, 주문을 다룬다.',
    steps: ['홈', { press: 1 }, { press: 0 }, '더 가벼운 걸로 보여줘', { press: 0 }, '장바구니에 담아줘', { press: 0 }, { press: -1 }, '2인용 텐트 추천해줘'],
  },
  {
    id: 'shop-en', domain: 'shopping', lang: 'en',
    brief: 'A bookstore app: browse by genre, see book details, compare editions, check out.',
    steps: ['home', { press: 0 }, { press: 1 }, 'Is there a paperback edition?', { press: 0 }, 'add it to my cart', { press: -1 }, 'recommend something similar', { press: 0 }],
  },
  {
    id: 'dash-ko', domain: 'dashboard', lang: 'ko',
    brief: '소규모 팀의 프로젝트 현황판. 프로젝트, 작업, 담당자, 일정, 지연 항목을 다룬다.',
    steps: ['홈', { press: 0 }, { press: 0 }, '지연된 작업만 보여줘', { press: 0 }, '담당자가 누구야?', { press: -1 }, '이번 주 마감 일정', { press: 1 }],
  },
  {
    id: 'dash-en', domain: 'dashboard', lang: 'en',
    brief: 'A personal finance dashboard: accounts, monthly spending by category, recurring payments, savings goals.',
    steps: ['home', { press: 1 }, { press: 0 }, 'How does that compare to last month?', { press: 0 }, { press: -1 }, 'show my recurring payments', { press: 0 }, 'cancel that one'],
  },
];
