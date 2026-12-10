// Mock answers for the shop. Products and prices are made up. English and Korean (?lang=ko).
import { mockAgent } from '../shared/mock.js';
import { t } from '../shared/i18n.js';

const ASK = { type: 'Input', role: 'ask', props: { placeholder: t('예: 달리기할 때 쓸 10만 원 이하', 'e.g. Something for running under $100') } };
const ANC = t('노이즈 캔슬링', 'Noise cancelling');

// Prices are stored in dollars; the Korean version shows them as won at a round made-up rate.
const price = (n) => t(`${(n * 1000).toLocaleString('en-US')}원`, `$${n}`);
const P = (id, name, kind, usd, hue, battery, weight, anc, blurb) => ({ id, name, kind, price: usd, hue, battery, weight, anc, blurb });
const PRODUCTS = [
  P('aria', 'Aria Studio', t('오버이어 · 노이즈 캔슬링', 'Over-ear · Noise cancelling'), 129, 250, t('30시간', '30 h'), '254 g', true,
    t('Aria Studio는 두루 쓰기 좋아요. 오래 써도 편하고, 사무실 소음 정도는 잘 막아 줘요.', 'Aria Studio is the all-rounder: comfortable for long sessions, with noise cancelling that handles an open office well.')),
  P('pebble', 'Pebble Buds', t('인이어', 'In-ear'), 59, 20, t('7시간', '7 h'), t('한쪽 5 g', '5 g each'), false,
    t('Pebble Buds는 작고 가벼워요. 노이즈 캔슬링이 없어서 조용한 곳이나 짧은 이동에 맞아요.', 'Pebble Buds are small and light. They have no noise cancelling, so they suit quiet places and short trips.')),
  P('trail', 'Trail Open', t('오픈형 · 운동용', 'Open-ear · Sport'), 89, 140, t('10시간', '10 h'), '29 g', false,
    t('Trail Open은 귀를 막지 않아서 달리면서도 차 소리가 들려요. 땀에 강해요.', 'Trail Open leaves your ears uncovered, so you still hear traffic while running. It is sweat resistant.')),
  P('nimbus', 'Nimbus Pro', t('오버이어 · 노이즈 캔슬링', 'Over-ear · Noise cancelling'), 249, 300, t('40시간', '40 h'), '268 g', true,
    t('Nimbus Pro는 이 목록에서 노이즈 캔슬링이 가장 강하고 배터리가 가장 길어요. 가격도 가장 높아요.', 'Nimbus Pro has the strongest noise cancelling in this list and the longest battery, at the highest price.')),
  P('loop', 'Loop Lite', t('온이어', 'On-ear'), 39, 190, t('20시간', '20 h'), '120 g', false,
    t('Loop Lite는 가장 저렴해요. 가볍고 접히며, 통화와 팟캐스트에는 충분해요.', 'Loop Lite is the budget pick: light, foldable, and good enough for calls and podcasts.')),
  P('echo', 'Echo Mini', t('인이어 · 노이즈 캔슬링', 'In-ear · Noise cancelling'), 99, 60, t('6시간', '6 h'), t('한쪽 5 g', '5 g each'), true,
    t('Echo Mini는 여기서 노이즈 캔슬링을 가장 싸게 쓸 수 있는 제품이에요. 주머니에 들어가요.', 'Echo Mini is the least expensive way to get noise cancelling here, in a pocketable size.')),
];
const SAY = {
  under: t('10만 원 이하', 'Under $100'), anc: t('노이즈 캔슬링 있는 것', 'With noise cancelling'),
  cart: t('장바구니 보기', 'Show my cart'), all: t('전체 보기', 'Show all'),
  about: (p) => t(`${p.name} 알려 줘`, `Tell me about ${p.name}`),
  add: (p) => t(`${p.name} 장바구니에 담기`, `Add ${p.name} to cart`),
  compare: (a, b) => t(`${a.name}와 ${b.name} 비교`, `Compare ${a.name} with ${b.name}`),
};
const yes = (b) => (b ? t('있음', 'Yes') : t('없음', 'No'));
const find = (text) => PRODUCTS.filter((p) => text.toLowerCase().includes(p.name.toLowerCase()))
  .sort((a, b) => text.toLowerCase().indexOf(a.name.toLowerCase()) - text.toLowerCase().indexOf(b.name.toLowerCase()));
const card = (p) => ({ type: 'Product', role: `p-${p.id}`, props: { name: p.name, kind: p.kind, price: price(p.price), hue: p.hue, say: SAY.about(p) } });
const grid = (list) => ({ type: 'Products', children: list.map(card) });
const asked = (said, answer, rest) => [{ type: 'Bubble', props: { text: said } }, { type: 'Answer', props: { text: answer } }, ...rest, ASK];

// The cart lives in the agent, like server-side state would. reset() is for tests.
let cart = [];
export const reset = () => { cart = []; };

const SCREENS = {
  home: () => ({
    id: 'home', transition: 'back',
    blocks: [
      { type: 'Title', role: 'title', props: { title: t('헤드폰', 'Headphones'), subtitle: t('필요한 것을 말하거나 하나를 골라 보세요', 'Tell me what you need, or pick one') } },
      grid(PRODUCTS),
      { type: 'Chips', role: 'next', props: { items: [SAY.under, SAY.anc, SAY.cart] } },
      ASK,
    ],
  }),
  filter: (said, list, answer) => ({
    id: 'filter', transition: 'expand',
    blocks: asked(said, answer, [
      grid(list),
      { type: 'Chips', role: 'next', props: { items: [SAY.all, SAY.cart] } },
    ]),
  }),
  detail: (p) => {
    const other = PRODUCTS.find((x) => x.id !== p.id && x.anc === p.anc) || PRODUCTS[0];
    return {
      id: `detail-${p.id}`, transition: 'drill',
      blocks: [
        { type: 'Detail', role: `p-${p.id}`, props: { name: p.name, kind: p.kind, price: price(p.price), hue: p.hue } },
        { type: 'Answer', props: { text: p.blurb } },
        { type: 'Stats', props: { items: [{ label: t('배터리', 'Battery'), value: p.battery }, { label: t('무게', 'Weight'), value: p.weight }, { label: ANC, value: yes(p.anc) }] } },
        { type: 'Chips', role: 'next', props: { items: [SAY.add(p), SAY.compare(p, other), SAY.all] } },
        ASK,
      ],
    };
  },
  compare: (said, a, b) => {
    const cheaper = a.price < b.price ? a : b, gap = price(Math.abs(a.price - b.price));
    const ancLine = a.anc === b.anc ? t('노이즈 캔슬링은 둘이 같아요.', 'Both are the same on noise cancelling.') : t(`노이즈 캔슬링은 ${a.anc ? a.name : b.name}에만 있어요.`, `Only ${a.anc ? a.name : b.name} has noise cancelling.`);
    return {
      id: 'compare', transition: 'expand',
      blocks: asked(said, t(`${cheaper.name}가 ${gap} 더 싸요. ${ancLine}`, `${cheaper.name} costs ${gap} less. ${ancLine}`), [
        grid([a, b]),
        { type: 'Compare', props: { columns: [a.name, b.name], rows: [
          { label: t('가격', 'Price'), values: [price(a.price), price(b.price)] },
          { label: t('배터리', 'Battery'), values: [a.battery, b.battery] },
          { label: t('무게', 'Weight'), values: [a.weight, b.weight] },
          { label: ANC, values: [yes(a.anc), yes(b.anc)] },
        ] } },
        { type: 'Chips', role: 'next', props: { items: [SAY.add(a), SAY.add(b), SAY.all] } },
      ]),
    };
  },
  cart: () => ({
    id: 'cart', transition: 'expand',
    blocks: [
      { type: 'Title', role: 'title', props: { title: t('장바구니', 'Your cart'), subtitle: cart.length ? t('이 샘플에서는 결제되지 않아요', 'Nothing is charged in this sample') : t('비어 있어요', 'It is empty') } },
      { type: 'CartLines', children: cart.map((p) => ({ type: 'CartLine', role: `p-${p.id}`, props: { name: p.name, price: price(p.price), hue: p.hue } })) },
      { type: 'Stats', props: { items: [{ label: t('담은 수', 'Items'), value: String(cart.length) }, { label: t('합계', 'Total'), value: price(cart.reduce((s, p) => s + p.price, 0)) }] } },
      { type: 'Chips', role: 'next', props: { items: [SAY.all] } },
      ASK,
    ],
  }),
};

function route(said) {
  if (!said || /^(show all|start over|전체 보기|처음으로)$/i.test(said)) return SCREENS.home();
  const named = find(said);
  if (/^add |담기$/i.test(said) && named[0]) {
    if (!cart.includes(named[0])) cart.push(named[0]);
    return SCREENS.cart();
  }
  if (/cart|장바구니/i.test(said)) return SCREENS.cart();
  if (/compare|비교/i.test(said) && named.length >= 2) return SCREENS.compare(said, named[0], named[1]);
  if (named[0]) return SCREENS.detail(named[0]);
  if (/under \$?100|10만 원/i.test(said)) return SCREENS.filter(said, PRODUCTS.filter((p) => p.price < 100), t('10만 원 이하는 네 개예요. 그중 노이즈 캔슬링이 있는 것은 Echo Mini뿐이에요.', 'Four are under $100. Echo Mini is the only one of them with noise cancelling.'));
  if (/noise|노이즈/i.test(said)) return SCREENS.filter(said, PRODUCTS.filter((p) => p.anc), t('노이즈 캔슬링이 있는 것은 세 개예요. Nimbus Pro가 가장 강하고 Echo Mini가 가장 저렴해요.', 'Three have noise cancelling. Nimbus Pro is the strongest, Echo Mini the least expensive.'));
  if (/run|sport|달리|운동/i.test(said)) return SCREENS.filter(said, PRODUCTS.filter((p) => p.id === 'trail' || p.id === 'pebble'), t('달리기에는 귀를 막지 않는 Trail Open이 맞아요. 더 가벼운 쪽을 원하면 Pebble Buds예요.', 'For running, Trail Open keeps your ears open to traffic. Pebble Buds are the lighter alternative.'));
  return SCREENS.filter(said, PRODUCTS, t('이 샘플에는 준비된 답이 없어서 전체를 보여 드려요.', 'This sample has no prepared answer for that, so here is everything.'));
}

export const respond = mockAgent(route);
