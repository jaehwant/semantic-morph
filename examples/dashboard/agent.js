// Mock answers for the dashboard. All figures are made up. English and Korean (?lang=ko).
import { mockAgent } from '../shared/mock.js';
import { t } from '../shared/i18n.js';

const ASK = { type: 'Input', role: 'ask', props: { placeholder: t('예: 가장 많이 변한 것은?', 'e.g. What changed most?') } };
const SAY = {
  week: t('최근 7일', 'Last 7 days'), month: t('최근 30일', 'Last 30 days'),
  movers: t('가장 많이 변한 것은?', 'What changed most?'),
  back: t('개요로 돌아가기', 'Back to overview'),
  details: t('자세히', 'details'), region: t('지역별', 'by region'), day: t('요일별', 'by day'),
};

const METRICS = [
  { id: 'revenue', label: t('매출', 'Revenue'), week: [t('4,820만 원', '$48.2k'), '+12%', true], month: [t('1억 9,600만 원', '$196k'), '+6%', true], pre: t('', '$'), post: t('만 원', 'k'),
    days: t([590, 640, 610, 720, 780, 830, 650], [5.9, 6.4, 6.1, 7.2, 7.8, 8.3, 6.5]), regions: t([2140, 1410, 860, 410], [21.4, 14.1, 8.6, 4.1]),
    why: t('매출이 한 주 사이 12% 늘었어요. 늘어난 부분은 대부분 주중 행사 뒤인 목요일과 금요일에 나왔어요.', 'Revenue rose 12% on the week. Most of the gain came on Thursday and Friday, after the mid-week campaign.') },
  { id: 'orders', label: t('주문', 'Orders'), week: [t('1,284건', '1,284'), '+8%', true], month: [t('5,310건', '5,310'), '+4%', true], pre: '', post: t('건', ''),
    days: [158, 171, 166, 190, 204, 221, 174], regions: [560, 381, 233, 110],
    why: t('주문은 8% 늘었어요. 매출보다 조금 덜 늘었으니 주문 한 건의 금액이 커진 셈이에요.', 'Orders rose 8%, a little less than revenue, so the average order got larger.') },
  { id: 'conversion', label: t('전환율', 'Conversion'), week: ['3.4%', t('−0.3%p', '−0.3 pt'), false], month: ['3.6%', t('+0.1%p', '+0.1 pt'), true], pre: '', post: '%',
    days: [3.7, 3.6, 3.5, 3.3, 3.2, 3.2, 3.4], regions: [3.9, 3.4, 3.0, 2.6],
    why: t('전환율이 0.3%p 내려갔어요. 행사로 방문은 늘었지만, 그렇게 들어온 방문자는 덜 샀어요.', 'Conversion slipped 0.3 points. Traffic from the campaign was up, and those visitors bought less often.') },
  { id: 'refunds', label: t('환불', 'Refunds'), week: [t('37건', '37'), '+21%', false], month: [t('131건', '131'), '+9%', false], pre: '', post: t('건', ''),
    days: [3, 4, 4, 5, 6, 8, 7], regions: [15, 11, 7, 4],
    why: t('환불이 21% 늘었지만 원래 건수가 적어요. 37건 중 11건은 크기가 잘못 나간 상품 하나에서 나왔어요.', 'Refunds rose 21%, from a small base. Eleven of the 37 are for one product that shipped in the wrong size.') },
];
const DAYS = t(['월', '화', '수', '목', '금', '토', '일'], ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
const REGIONS = t(['북부', '서부', '남부', '동부'], ['North', 'West', 'South', 'East']);

const of = (said) => METRICS.find((m) => said.toLowerCase().startsWith(m.label.toLowerCase()));
const tile = (m, range) => {
  const [value, delta, good] = m[range];
  return { type: 'Metric', role: `m-${m.id}`, props: { label: m.label, value, delta, good, say: `${m.label} ${SAY.details}` } };
};
const focus = (m) => {
  const [value, delta, good] = m.week;
  return { type: 'Focus', role: `m-${m.id}`, props: { label: m.label, value, delta, good } };
};
const bars = (m, by) => ({
  type: 'Bars', role: 'chart',
  props: { title: `${m.label} ${by === 'day' ? SAY.day : SAY.region}`, items: (by === 'day' ? DAYS : REGIONS).map((label, i) => {
    const value = (by === 'day' ? m.days : m.regions)[i];
    return { label, value, display: `${m.pre}${value.toLocaleString('en-US')}${m.post}` };
  }) },
});

const SCREENS = {
  overview: (range) => ({
    id: `overview-${range}`, transition: 'back',
    blocks: [
      { type: 'Title', role: 'title', props: { title: range === 'week' ? SAY.week : SAY.month, subtitle: t('이전 기간과 비교', 'Compared with the period before') } },
      { type: 'Metrics', children: METRICS.map((m) => tile(m, range)) },
      { type: 'Chips', role: 'next', props: { items: [range === 'week' ? SAY.month : SAY.week, SAY.movers] } },
      ASK,
    ],
  }),
  detail: (m, by) => ({
    id: `${m.id}-${by}`, transition: 'drill',
    blocks: [
      focus(m),
      bars(m, by),
      { type: 'Answer', props: { text: by === 'day' ? m.why : t('지역별로 보면 북부가 가장 크고 동부가 가장 작아요.', `North is the largest region for ${m.label.toLowerCase()}, and East the smallest.`) } },
      { type: 'Chips', role: 'next', props: { items: [by === 'day' ? `${m.label} ${SAY.region}` : `${m.label} ${SAY.details}`, SAY.back] } },
      ASK,
    ],
  }),
  movers: (said) => ({
    id: 'movers', transition: 'expand',
    blocks: [
      { type: 'Bubble', props: { text: said } },
      { type: 'Answer', props: { text: t('환불이 가장 많이 변했고(+21%), 그다음이 매출(+12%)이에요. 환불부터 보는 게 좋아요. 늘어난 부분이 상품 하나에서 나왔어요.', 'Refunds moved most (+21%), then revenue (+12%). Refunds are worth a look first: the rise comes from one product.') } },
      { type: 'Metrics', children: [METRICS[3], METRICS[0]].map((m) => tile(m, 'week')) },
      { type: 'Chips', role: 'next', props: { items: [SAY.back] } },
      ASK,
    ],
  }),
  unknown: (said) => ({
    id: 'unknown', transition: 'expand',
    blocks: [
      { type: 'Bubble', props: { text: said } },
      { type: 'Answer', props: { text: t('이 샘플에는 준비된 답이 없어요. 타일 하나를 눌러 보세요.', 'This sample has no prepared answer for that. Try one of the tiles.') } },
      { type: 'Metrics', children: METRICS.map((m) => tile(m, 'week')) },
      { type: 'Chips', role: 'next', props: { items: [SAY.back] } },
      ASK,
    ],
  }),
};

function route(said) {
  if (!said || /overview|7 days|start over|개요|7일|처음으로/i.test(said)) return SCREENS.overview('week');
  if (/30 days|30일/i.test(said)) return SCREENS.overview('month');
  const m = of(said);
  if (m) return SCREENS.detail(m, /by region|지역별/i.test(said) ? 'region' : 'day');
  if (/changed most|가장 많이 변한/i.test(said)) return SCREENS.movers(said);
  return SCREENS.unknown(said);
}

export const respond = mockAgent(route);
