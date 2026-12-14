// Mock answers for the project workspace. Tasks and people are made up. English and Korean (?lang=ko).
// The agent keeps two things between turns, as a real one would from the conversation: the view and the filter.
import { mockAgent } from '../shared/mock.js';
import { t } from '../shared/i18n.js';

const PEOPLE = t(['민아', '레오', '소피아', '준', '아마라'], ['Mina', 'Leo', 'Sofia', 'Jun', 'Amara']);
const STATUS = t(['할 일', '진행 중', '검토 중', '완료'], ['Backlog', 'In progress', 'In review', 'Done']);
const TAGS = { Design: t('디자인', 'Design'), Web: t('웹', 'Web'), Backend: t('백엔드', 'Backend'), Marketing: t('마케팅', 'Marketing'), QA: 'QA' };
const PRIORITY = { high: t('높음', 'High'), medium: t('보통', 'Medium'), low: t('낮음', 'Low') };
// Fifteen working days: Dec 7 to Dec 25. Today is Monday, Dec 14.
const DATES = [7, 8, 9, 10, 11, 14, 15, 16, 17, 18, 21, 22, 23, 24, 25];
const TODAY = 5;
const day = (i) => t(`12/${DATES[i]}`, `Dec ${DATES[i]}`);

// id, English, Korean, tag, person, status, start, end, priority, progress
const TASKS = [
  [1, 'Pricing page redesign', '가격 페이지 개편', 'Design', 0, 3, 0, 2, 'medium', 100],
  [2, 'New onboarding flow', '새 온보딩 흐름', 'Design', 0, 2, 2, 5, 'high', 80],
  [3, 'Launch illustrations', '출시 일러스트', 'Design', 0, 1, 5, 8, 'low', 40],
  [4, 'Dark mode polish', '다크 모드 다듬기', 'Design', 0, 0, 9, 11, 'low', 0],
  [5, 'Landing page build', '랜딩 페이지 제작', 'Web', 1, 1, 3, 7, 'high', 55],
  [6, 'Checkout upgrade path', '결제 업그레이드 경로', 'Web', 1, 1, 1, 4, 'high', 60],
  [7, 'Docs site migration', '문서 사이트 이전', 'Web', 1, 0, 8, 12, 'medium', 0],
  [8, 'Changelog page', '변경 내역 페이지', 'Web', 1, 3, 0, 1, 'low', 100],
  [9, 'Billing API v2', '결제 API v2', 'Backend', 3, 2, 0, 4, 'high', 90],
  [10, 'Usage metering', '사용량 측정', 'Backend', 3, 1, 4, 8, 'high', 45],
  [11, 'Data export endpoint', '데이터 내보내기 API', 'Backend', 3, 0, 9, 12, 'medium', 0],
  [12, 'Rate limit rollout', '요청 제한 적용', 'Backend', 3, 3, 1, 3, 'medium', 100],
  [13, 'Launch announcement post', '출시 공지 글', 'Marketing', 2, 1, 5, 9, 'high', 30],
  [14, 'Customer email sequence', '고객 안내 메일', 'Marketing', 2, 0, 8, 10, 'medium', 0],
  [15, 'Press kit', '보도 자료 묶음', 'Marketing', 2, 2, 3, 5, 'medium', 85],
  [16, 'Launch video script', '출시 영상 대본', 'Marketing', 2, 3, 0, 2, 'low', 100],
  [17, 'Webinar signup page', '웨비나 신청 페이지', 'Marketing', 2, 0, 10, 13, 'low', 0],
  [18, 'Regression test pass', '회귀 테스트', 'QA', 4, 1, 5, 9, 'high', 35],
  [19, 'Load test at 5× traffic', '5배 트래픽 부하 시험', 'QA', 4, 0, 7, 9, 'high', 0],
  [20, 'Accessibility audit', '접근성 점검', 'QA', 4, 2, 2, 4, 'medium', 75],
  [21, 'Mobile smoke tests', '모바일 기본 동작 시험', 'QA', 4, 0, 10, 12, 'medium', 0],
  [22, 'Migration runbook', '이전 절차서', 'Backend', 3, 0, 11, 13, 'medium', 0],
  [23, 'Launch day checklist', '출시일 점검표', 'QA', 4, 0, 13, 14, 'high', 0],
  [24, 'Upgrade banner in app', '앱 내 업그레이드 배너', 'Web', 1, 0, 12, 14, 'medium', 0],
].map(([id, en, ko, tag, person, status, start, end, priority, progress]) =>
  ({ id, title: t(ko, en), tag, person, status, start, end, priority, progress, late: status < 3 && end < TODAY }));

const SAY = {
  board: t('보드로 보기', 'Show as a board'), timeline: t('일정표로 보기', 'Show as a timeline'), table: t('표로 보기', 'Show as a table'), people: t('담당자별로 보기', 'Group by person'),
  week: t('이번 주 마감만', 'Due this week'), risk: t('위험한 업무는?', 'What is at risk?'), all: t('전체 보기', 'Show all'), back: t('돌아가기', 'Back'),
  open: (title) => t(`"${title}" 열기`, `Open "${title}"`),
};
const VIEW = { board: t('보드', 'Board'), timeline: t('일정표', 'Timeline'), table: t('표', 'Table'), people: t('담당자별', 'By person') };
const FILTER = {
  week: { label: t('이번 주 마감', 'Due this week'), keep: (x) => x.status < 3 && x.end >= TODAY && x.end <= TODAY + 4 },
  risk: { label: t('위험한 업무', 'At risk'), keep: (x) => x.late || x.id === 10 || x.id === 19 },
};
const NOTE = {
  week: t('이번 주에 끝나야 하는 업무예요. 출시 공지 글과 회귀 테스트가 금요일에 함께 몰려 있어요.', 'These have to finish this week. The announcement post and the regression pass both land on Friday.'),
  risk: t('세 건이 기한을 넘기고도 열려 있어요. 가장 눈여겨볼 것은 결제 API v2예요. 사용량 측정과 부하 시험이 이 업무를 기다리고 있어요.', 'Three tasks are past their date and still open. Billing API v2 is the one to watch: usage metering and the load test are waiting on it.'),
  unknown: t('이 샘플에는 준비된 답이 없어요. 보기를 바꾸거나, "이번 주 마감만", "위험한 업무는?"을 물어보세요.', 'This sample has no prepared answer for that. Change the view, or ask "Due this week" or "What is at risk?".'),
};

let state;
export const reset = () => { state = { view: 'board', filter: null }; };
reset();

const base = (x) => ({ title: x.title, tag: TAGS[x.tag], person: PEOPLE[x.person], priority: x.priority, due: day(x.end), late: x.late, done: x.status === 3, say: SAY.open(x.title) });
const as = (type, x, more) => ({ type, role: `t-${x.id}`, props: { ...base(x), ...more } });
const group = (list, n, key) => Array.from({ length: n }, (_, i) => list.filter((x) => x[key] === i));

const BODY = {
  board: (list) => [{ type: 'Board', children: group(list, 4, 'status').map((xs, i) => ({ type: 'Column', props: { title: STATUS[i] }, children: xs.map((x) => as('TaskCard', x)) })) }],
  people: (list) => [{ type: 'Board', children: group(list, 5, 'person').map((xs, i) => ({ type: 'Column', props: { title: PEOPLE[i], person: true }, children: xs.map((x) => as('TaskCard', x, { status: STATUS[x.status] })) })) }],
  timeline: (list) => [{ type: 'Timeline', props: { days: DATES.map(String), today: TODAY },
    children: group(list, 5, 'person').map((xs, i) => ({ type: 'Lane', props: { title: PEOPLE[i] }, children: xs.map((x) => as('TaskBar', x, { start: x.start, end: x.end })) })) }],
  table: (list) => [{ type: 'Table', props: { columns: t(['업무', '담당자', '상태', '마감', '분야'], ['Task', 'Owner', 'Status', 'Due', 'Area']) },
    children: [...list].sort((a, b) => a.end - b.end).map((x) => as('TaskRow', x, { status: STATUS[x.status] })) }],
};

function screen(note) {
  const list = state.filter ? TASKS.filter(FILTER[state.filter].keep) : TASKS;
  const late = list.filter((x) => x.late).length;
  const others = Object.keys(VIEW).filter((v) => v !== state.view);
  return {
    id: `${state.view}${state.filter ? `-${state.filter}` : ''}`, transition: 'swap', nav: state.view,
    suggest: [SAY[others[0]], SAY[others[1]], ...(state.filter ? [SAY.all] : [SAY.week, SAY.risk])],
    blocks: [
      { type: 'Head', role: 'head', props: { title: state.filter ? `${VIEW[state.view]} · ${FILTER[state.filter].label}` : VIEW[state.view],
        subtitle: t(`업무 ${list.length}건 · 기한 넘김 ${late}건`, `${list.length} tasks · ${late} past due`) } },
      ...(note || state.filter ? [{ type: 'Note', role: 'note', props: { text: note || NOTE[state.filter] } }] : []),
      ...BODY[state.view](list),
    ],
  };
}

function page(x) {
  const same = TASKS.filter((y) => y.tag === x.tag && y !== x);
  const theirs = TASKS.filter((y) => y.person === x.person && y !== x && !same.includes(y));
  const rows = (list) => list.map((y) => as('TaskRow', y, { status: STATUS[y.status] }));
  const waiting = same.filter((y) => y.status < 3 && y.start > x.start).length;
  return {
    id: 'task', transition: 'drill', nav: '', suggest: [SAY.back, SAY[state.view === 'timeline' ? 'board' : 'timeline']],
    blocks: [
      as('TaskPage', x, { status: STATUS[x.status], priorityLabel: PRIORITY[x.priority], progress: x.progress }),
      { type: 'Note', role: 'note', props: { text: x.late
        ? t(`${day(x.end)}에 끝났어야 하는 업무예요. ${TAGS[x.tag]} 업무 ${waiting}건이 이 뒤에 잡혀 있어요.`, `This was due ${day(x.end)}. ${waiting} more ${TAGS[x.tag]} tasks are scheduled after it.`)
        : t(`${day(x.start)}부터 ${day(x.end)}까지예요. 진행률은 ${x.progress}%예요.`, `Runs ${day(x.start)} to ${day(x.end)}, ${x.progress}% done.`) } },
      { type: 'Section', props: { title: t(`다른 ${TAGS[x.tag]} 업무`, `Other ${TAGS[x.tag]} tasks`) }, children: rows(same) },
      ...(theirs.length ? [{ type: 'Section', props: { title: t(`${PEOPLE[x.person]} 님의 다른 업무`, `Also with ${PEOPLE[x.person]}`) }, children: rows(theirs) }] : []),
    ],
  };
}

function route(said) {
  if (!said) { reset(); return screen(); }
  const s = said.toLowerCase();
  const task = TASKS.find((x) => s.includes(x.title.toLowerCase()));
  if (task) return page(task);
  if (/board|보드/.test(s)) state.view = 'board';
  else if (/timeline|schedule|일정/.test(s)) state.view = 'timeline';
  else if (/table|list|표로|목록/.test(s)) state.view = 'table';
  else if (/person|people|owner|담당자/.test(s)) state.view = 'people';
  else if (/this week|이번 주/.test(s)) state.filter = 'week';
  else if (/risk|late|overdue|위험|지연|늦/.test(s)) state.filter = 'risk';
  else if (/show all|everything|전체|모두/.test(s)) state.filter = null;
  else if (!/back|돌아가기/.test(s)) return screen(NOTE.unknown);
  return screen();
}

export const respond = mockAgent(route);
