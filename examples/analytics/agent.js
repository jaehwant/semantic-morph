// Mock answers for the analytics workspace. All figures are made up. English and Korean (?lang=ko).
import { mockAgent } from '../shared/mock.js';
import { t } from '../shared/i18n.js';

// id, label, [value, delta, good] for 7 and 30 days, the last 14 days, the 14 days before
const KPIS = [
  ['revenue', t('매출', 'Revenue'), ['$44.9k', '−14%', false], ['$201k', '+3%', true], [6.6, 6.9, 7.1, 7.4, 7.2, 7.6, 7.8, 7.5, 7.0, 6.2, 5.8, 5.9, 6.1, 6.4], [6.9, 7.0, 7.2, 7.1, 7.3, 7.4, 7.2, 7.3, 7.5, 7.4, 7.6, 7.5, 7.7, 7.6]],
  ['orders', t('주문', 'Orders'), ['1,131', '−9%', false], ['5,010', '+2%', true], [172, 178, 181, 186, 183, 190, 193, 188, 176, 160, 151, 152, 155, 161], [170, 174, 176, 175, 179, 181, 178, 180, 183, 182, 185, 184, 187, 186]],
  ['conversion', t('전환율', 'Conversion'), ['3.1%', t('−0.4%p', '−0.4 pt'), false], ['3.4%', t('+0.1%p', '+0.1 pt'), true], [3.5, 3.5, 3.6, 3.6, 3.5, 3.6, 3.7, 3.5, 3.3, 3.0, 2.9, 3.0, 3.1, 3.2], [3.4, 3.4, 3.5, 3.4, 3.5, 3.5, 3.4, 3.5, 3.5, 3.5, 3.6, 3.5, 3.6, 3.5]],
  ['aov', t('주문당 금액', 'Average order'), ['$39.70', '−5%', false], ['$40.10', '+1%', true], [38.4, 38.8, 39.2, 39.8, 39.3, 40.0, 40.4, 39.9, 39.8, 38.8, 38.4, 38.8, 39.4, 39.8], [40.6, 40.2, 40.9, 40.6, 40.8, 40.9, 40.4, 40.6, 41.0, 40.7, 41.1, 40.8, 41.2, 40.9]],
  ['customers', t('신규 고객', 'New customers'), ['412', '−17%', false], ['1,902', '−2%', false], [66, 68, 71, 73, 70, 75, 77, 72, 64, 55, 51, 53, 56, 61], [67, 69, 70, 69, 71, 72, 70, 71, 73, 72, 74, 73, 75, 74]],
  ['refunds', t('환불률', 'Refund rate'), ['2.1%', t('+0.2%p', '+0.2 pt'), false], ['1.9%', t('변화 없음', 'no change'), true], [1.9, 1.8, 1.9, 1.9, 2.0, 1.9, 1.9, 2.0, 2.0, 2.1, 2.2, 2.1, 2.1, 2.1], [1.9, 1.9, 1.8, 1.9, 1.9, 2.0, 1.9, 1.9, 1.9, 1.8, 1.9, 1.9, 1.9, 1.9]],
].map(([id, label, week, month, points, before]) => ({ id, label, week, month, points, before }));

// id, label, value, delta, good, share of revenue (%)
const row = ([id, label, value, delta, good, share]) => ({ id, label, value, delta, good, share });
const GROUPS = [
  { title: t('유입 경로', 'Channels'), kind: t('유입 경로', 'Channel'), rows: [
    ['c-organic', t('자연 검색', 'Organic search'), '$16.8k', '+2%', true, 37], ['c-paid', t('검색 광고', 'Paid search'), '$9.4k', '−31%', false, 21],
    ['c-email', t('이메일', 'Email'), '$8.1k', '−4%', false, 18], ['c-direct', t('직접 방문', 'Direct'), '$6.9k', '+1%', true, 15], ['c-social', t('소셜', 'Social'), '$3.7k', '−6%', false, 8]].map(row) },
  { title: t('상품', 'Products'), kind: t('상품', 'Product'), rows: [
    ['p-team', t('팀 요금제', 'Team plan'), '$17.2k', '−6%', false, 38], ['p-starter', t('스타터 요금제', 'Starter plan'), '$9.9k', '−18%', false, 22],
    ['p-business', t('비즈니스 요금제', 'Business plan'), '$9.1k', '−3%', false, 20], ['p-seats', t('추가 좌석', 'Add-on seats'), '$5.2k', '+4%', true, 12], ['p-annual', t('연간 전환', 'Annual upgrade'), '$3.5k', '−9%', false, 8]].map(row) },
  { title: t('지역', 'Regions'), kind: t('지역', 'Region'), rows: [
    ['r-north', t('북부', 'North'), '$18.4k', '−5%', false, 41], ['r-west', t('서부', 'West'), '$11.0k', '−12%', false, 25],
    ['r-south', t('남부', 'South'), '$9.2k', '−3%', false, 20], ['r-east', t('동부', 'East'), '$6.3k', '−2%', false, 14]].map(row) },
];
const CAUSES = {
  'c-paid': t('12월 9일에 월 예산이 바닥나 광고 지출이 멈췄어요. 클릭이 34% 줄었어요.', 'Spend was capped on Dec 9 when the monthly budget ran out. Clicks fell 34%.'),
  'p-starter': t('검색 광고로 들어온 방문자는 대부분 스타터 요금제를 사요. 그래서 광고와 함께 줄었어요.', 'Most paid-search visitors buy Starter, so it fell with that channel.'),
  'r-west': t('서부 지역에서 연말 행사가 이틀 일찍 끝났어요.', 'The holiday promo ended two days early in the West region.'),
};
const CAMPAIGNS = [['m-brand', t('브랜드 키워드', 'Brand keywords'), '$4.1k', '−8%', false, 44], ['m-competitor', t('경쟁사 키워드', 'Competitor terms'), '$2.2k', '−41%', false, 23],
  ['m-holiday', t('연말 행사', 'Holiday promo'), '$1.9k', '−52%', false, 20], ['m-retarget', t('재방문 유도', 'Retargeting'), '$1.2k', '−12%', false, 13]].map(row);
const VIA_PAID = [['p-starter', t('스타터 요금제', 'Starter plan'), '$5.3k', '−36%', false, 56], ['p-team', t('팀 요금제', 'Team plan'), '$3.0k', '−24%', false, 32], ['p-annual', t('연간 전환', 'Annual upgrade'), '$1.1k', '−19%', false, 12]].map(row);
const PAID_POINTS = [1.7, 1.8, 1.8, 1.9, 1.8, 1.9, 2.0, 1.9, 1.6, 1.1, 0.9, 0.9, 1.0, 1.1];
const TICKS = t(['12/1', '12/3', '12/5', '12/7', '12/9', '12/11', '12/13'], ['Dec 1', 'Dec 3', 'Dec 5', 'Dec 7', 'Dec 9', 'Dec 11', 'Dec 13']);

const SAY = {
  why: (label) => t(`${label} 지표가 왜 변했어?`, `Why did ${label} change?`), drop: t('매출이 왜 떨어졌어?', 'Why did revenue drop?'),
  week: t('최근 7일', 'Last 7 days'), month: t('최근 30일', 'Last 30 days'), back: t('개요로 돌아가기', 'Back to overview'),
  details: (label) => t(`${label} 자세히`, `${label} details`), raise: t('예산을 늘리면?', 'What if we raise the budget?'),
};
const RANGE = { week: SAY.week, month: SAY.month };
const all = GROUPS.flatMap((g) => g.rows.map((r) => ({ ...r, kind: g.kind })));

let range;
export const reset = () => { range = 'week'; };
reset();

const kpi = (type, k, more) => { const [value, delta, good] = k[range]; return { type, role: `k-${k.id}`, props: { label: k.label, value, delta, good, ...more } }; };
const line = (r, more) => ({ type: 'Row', role: r.id, props: { label: r.label, value: r.value, delta: r.delta, good: r.good, share: r.share, ...more } });
const panel = (title, rows) => ({ type: 'Panel', props: { title }, children: rows });
const chart = (title, points, compare) => ({ type: 'Chart', role: 'chart', props: { title, points, compare, ticks: TICKS, legend: compare && t('점선: 그 전 14일', 'Dashed: the 14 days before') } });
const strip = (except) => ({ type: 'Strip', children: KPIS.filter((k) => k !== except).map((k) => kpi('KpiChip', k, { say: SAY.why(k.label) })) });
const pressable = (r) => (r.id === 'c-paid' ? { say: SAY.details(r.label) } : {});

const overview = () => ({
  id: `overview-${range}`, transition: 'back', nav: 'overview', suggest: [SAY.drop, range === 'week' ? SAY.month : SAY.week],
  blocks: [
    { type: 'Head', role: 'head', props: { title: t('개요', 'Overview'), subtitle: `${RANGE[range]} · ${t('이전 기간과 비교', 'compared with the period before')}` } },
    { type: 'Kpis', children: KPIS.map((k) => kpi('Kpi', k, { points: k.points, say: SAY.why(k.label) })) },
    chart(t('매출, 최근 14일', 'Revenue, last 14 days'), KPIS[0].points),
    { type: 'Panels', children: GROUPS.map((g) => panel(g.title, g.rows.map((r) => line(r, pressable(r))))) },
  ],
});

// The asked metric becomes the heading, the others shrink into a strip, and the rows that explain the change
// come out of their panels as findings.
function investigate(k) {
  const causes = k.id === 'revenue' && range === 'week';
  const found = causes ? all.filter((r) => CAUSES[r.id]) : [];
  return {
    id: `why-${k.id}`, transition: 'drill', nav: k.id, suggest: [SAY.back, range === 'week' ? SAY.month : SAY.week],
    blocks: [
      kpi('KpiFocus', k, { caption: RANGE[range] }),
      strip(k),
      { type: 'Note', role: 'note', props: { text: causes
        ? t('매출이 한 주 사이 14% 줄었어요. 줄어든 금액의 약 70%가 검색 광고 한 곳에서 나왔고, 12월 9일부터 시작됐어요. 같은 원인이 상품과 지역에서도 보여요.', 'Revenue fell 14% on the week. About 70% of the loss comes from one channel, paid search, starting Dec 9. The same cause shows up in one product and one region.')
        : t(`${k.label}의 최근 14일 흐름이에요. 이 샘플에는 매출(최근 7일)에만 원인 분석이 준비되어 있어요.`, `${k.label} over the last 14 days. This sample has a prepared root-cause answer for revenue (last 7 days) only.`) } },
      ...(found.length ? [{ type: 'Findings', children: found.map((r) => ({ type: 'Finding', role: r.id, props: { kind: r.kind, label: r.label, delta: r.delta, good: r.good, text: CAUSES[r.id], ...pressable(r) } })) }] : []),
      chart(t(`${k.label}, 최근 14일`, `${k.label}, last 14 days`), k.points, k.before),
      { type: 'Panels', children: GROUPS.map((g) => panel(found.length ? t(`그 밖의 ${g.title}`, `Other ${g.title.toLowerCase()}`) : g.title, g.rows.filter((r) => !found.some((f) => f.id === r.id)).map((r) => line(r)))) },
    ],
  };
}

function paid(note) {
  const r = all.find((x) => x.id === 'c-paid');
  return {
    id: 'channel-paid', transition: 'drill', nav: 'revenue', suggest: [SAY.raise, SAY.drop, SAY.back],
    blocks: [
      { type: 'RowFocus', role: r.id, props: { kind: r.kind, label: r.label, value: r.value, delta: r.delta, good: r.good } },
      strip(),
      { type: 'Note', role: 'note', props: { text: note || t('줄어든 금액은 대부분 캠페인 두 개에서 나왔어요. 12월 9일에 예산 한도에 걸리면서 연말 행사와 경쟁사 키워드 캠페인이 멈췄어요.', 'Two campaigns account for most of the drop. Holiday promo and Competitor terms were paused when the budget cap was reached on Dec 9.') } },
      chart(t('검색 광고 매출, 최근 14일', 'Paid search revenue, last 14 days'), PAID_POINTS),
      { type: 'Panels', children: [panel(t('캠페인', 'Campaigns'), CAMPAIGNS.map((c) => line(c))), panel(t('검색 광고로 팔린 상품', 'Products sold through paid search'), VIA_PAID.map((p) => line(p)))] },
    ],
  };
}

function route(said) {
  if (!said) { reset(); return overview(); }
  const s = said.toLowerCase();
  if (/30 days|30일/.test(s)) { range = 'month'; return overview(); }
  if (/7 days|7일/.test(s)) { range = 'week'; return overview(); }
  if (/budget|예산/.test(s)) return paid(t('한도를 $1.5k 올리면 멈춘 두 캠페인이 다시 돌아요. 지난달 실적으로 보면 한 주에 매출 약 $3.9k가 돌아와요.', 'Raising the cap by $1.5k would bring both paused campaigns back. At last month\'s return that is about $3.9k of revenue a week.'));
  if (/paid search|검색 광고/.test(s)) return paid();
  if (/overview|back|개요|돌아가/.test(s)) return overview();
  const k = KPIS.find((x) => s.includes(x.label.toLowerCase())) || (/why|drop|왜|떨어/.test(s) ? KPIS[0] : null);
  if (k) return investigate(k);
  const o = overview();
  o.blocks.splice(1, 0, { type: 'Note', role: 'note', props: { text: t('이 샘플에는 준비된 답이 없어요. "매출이 왜 떨어졌어?"를 물어보세요.', 'This sample has no prepared answer for that. Try "Why did revenue drop?".') } });
  return o;
}

export const respond = mockAgent(route);
