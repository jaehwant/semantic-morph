// A work home that is not a fixed layout: every screen is composed from who is connecting,
// what they were doing last, the time, and what they just said. Saying what you want to do turns the home
// into a screen for that job: the menus it needs come along as cards (the weekly report becomes meeting
// material, the team status becomes the attendee check), and what you do there changes the home afterwards.
//
// This composer is a stand-in for a model. A real app would send the same context to an LLM and let it
// choose and order the blocks from the catalog; the screens would differ, the matching would not.
// All people, numbers and documents are made up.
import { mockAgent, stripRoles } from '../shared/mock.js';
import { lang as sharedLang } from '../shared/i18n.js';

let lang = sharedLang;
export const setLang = (l) => { lang = l === 'ko' ? 'ko' : 'en'; }; // for tests
const t = (ko, en) => (lang === 'ko' ? ko : en);

// Who is connecting, what they left unfinished, and when. Set by the page's "Simulate a visit" controls.
let context = { persona: 'member', last: 'none', time: 'morning' };
export const setContext = (c) => { context = { ...context, ...c }; resetState(); };

// What has been done in this visit. Actions on a task screen change it, and every screen is composed from it.
let state;
export function resetState() {
  state = { leave: 'draft', agendaSent: false, expense: 'open', report: 'draft', trip: 'none', notice: '', docs: null };
}
resetState();

// Documents in the approval queue. A team lead decides on other people's; everyone else follows their own.
const DOCS = {
  lead: () => [
    { id: 'trip', title: t('출장 신청 · 김OO', 'Travel request · J. K.'), meta: t('어제 올림', 'Submitted yesterday'), body: t('부산 2박 3일 · 예산 안 · 12월 24일 회의와 일정이 겹쳐요', 'Busan, 3 days · within budget · overlaps the Dec 24 meeting'), acts: [t('승인', 'Approve'), t('반려', 'Return')] },
    { id: 'gear', title: t('장비 구매 · 이OO', 'Equipment purchase · S. L.'), meta: t('3일째 대기', 'Waiting 3 days'), body: t('모니터 2대 · 팀 예산의 8% · 같은 품목을 지난달에도 샀어요', 'Two monitors · 8% of the team budget · the same item was bought last month'), acts: [t('승인', 'Approve'), t('반려', 'Return')] },
    { id: 'course', title: t('외부 교육 · 박OO', 'External training · M. P.'), meta: t('오늘 마감', 'Due today'), body: t('교육비 지원 한도 안 · 교육일에 팀 휴가자 없음', 'Within the training allowance · nobody else is out that day'), acts: [t('승인', 'Approve'), t('반려', 'Return')] },
  ],
  member: () => [
    { id: 'claim', title: t('경비 정산 · 반려됨', 'Expense claim · returned'), meta: t('사유: 영수증 누락', 'Reason: receipt missing'), body: t('12월 8일 점심 회의 영수증이 없어요. 첨부하면 바로 다시 올릴 수 있어요.', 'The receipt for the Dec 8 lunch meeting is missing. Attach it and it can go straight back.'), acts: [t('영수증 첨부하고 다시 올리기', 'Attach receipt and resubmit')] },
    { id: 'remote', title: t('재택 근무 신청 · 검토 중', 'Remote work request · in review'), meta: t('팀장 확인 대기', 'With your lead'), body: t('12월 셋째 주 3일 · 따로 할 일은 없어요', 'Three days in the third week of December · nothing for you to do'), acts: [] },
  ],
  newcomer: () => [],
};
const docs = () => (state.docs ||= DOCS[context.persona]());
const pending = () => docs().filter((d) => d.acts.length).length;

const WIDGETS = {
  approval: {
    label: () => t('결재', 'Approvals'),
    summary: (c) => {
      const n = pending(), mine = (state.leave === 'submitted' ? t(' · 휴가 신청 진행 중', ' · time-off request in progress') : '') + (state.trip === 'submitted' ? t(' · 출장 신청 진행 중', ' · travel request in progress') : '');
      if (c.persona === 'lead') return (n ? t(`내 승인을 기다리는 문서 ${n}건`, `${n} documents waiting for you`) : t('기다리는 문서 없음', 'Nothing waiting for you')) + mine;
      if (c.persona === 'newcomer') return t('올린 문서 없음', 'Nothing submitted yet') + mine;
      return (n ? t(`반려 ${n}건, 진행 중 1건`, `${n} returned, 1 in progress`) : t('진행 중 2건', '2 in progress')) + mine;
    },
    badge: () => (pending() ? String(pending()) : ''),
    items: (c) => (c.persona === 'lead'
      ? [t('출장 신청 · 김OO · 어제 올림', 'Travel request · J. K. · yesterday'), t('장비 구매 · 이OO · 3일째 대기', 'Equipment purchase · S. L. · waiting 3 days'), t('외부 교육 · 박OO · 오늘 마감', 'External training · M. P. · due today')]
      : [t('경비 정산 · 반려: 영수증 누락', 'Expense claim · returned: receipt missing'), t('재택 근무 신청 · 팀장 검토 중', 'Remote work request · with your lead')]),
    words: /결재|승인|반려|approv|sign/i,
  },
  leave: {
    label: () => t('휴가', 'Time off'),
    summary: (c) => (state.leave === 'submitted' ? t('12월 24일 ~ 26일 · 승인 대기', 'Dec 24 – 26 · waiting for approval')
      : c.last === 'leave' ? t('작성하던 신청서가 있어요', 'You have a draft request') : t('남은 연차 12일', '12 days left')),
    badge: (c) => (state.leave === 'submitted' ? t('신청함', 'Sent') : c.last === 'leave' ? t('작성 중', 'Draft') : ''),
    items: () => [t('기간: 12월 24일 ~ 26일 (3일)', 'Dates: Dec 24 – 26 (3 days)'), t('사유: 아직 비어 있음', 'Reason: still empty'), t('대리 업무자: 아직 정하지 않음', 'Cover: not chosen yet')],
    words: /휴가|연차|쉬|time off|\boff\b|leave|vacation/i,
  },
  meeting: {
    label: () => t('회의', 'Meetings'),
    summary: (c) => (c.time === 'morning' ? t('오늘 14:00 주간 회의', 'Weekly sync today at 14:00') : t('이번 주 남은 회의 1건', '1 meeting left this week')),
    badge: (c) => (c.time === 'morning' ? t('오늘', 'Today') : ''),
    items: () => [t('안건 1: 3분기 결과 공유', 'Agenda 1: Q3 results'), t('안건 2: 내년 계획 초안', 'Agenda 2: next year draft plan'), t('준비할 것: 지표 자료 1장', 'To prepare: one page of metrics')],
    words: /회의|미팅|안건|meeting|sync|agenda/i,
  },
  report: {
    label: () => t('주간 보고', 'Weekly report'),
    summary: (c) => (state.report === 'submitted' ? t('이번 주 보고 제출함', 'This week’s report is in') : c.last === 'report' ? t('초안 60% 작성됨', 'Draft 60% written') : t('금요일 마감', 'Due Friday')),
    badge: (c) => (state.report === 'submitted' ? t('제출함', 'Sent') : c.last === 'report' ? t('작성 중', 'Draft') : ''),
    items: () => [t('이번 주 한 일: 3개 적음', 'Done this week: 3 items written'), t('다음 주 계획: 비어 있음', 'Plan for next week: empty'), t('이슈: 비어 있음', 'Issues: empty')],
    words: /보고|리포트|report/i,
  },
  expense: {
    label: () => t('경비', 'Expenses'),
    summary: (c) => (state.expense === 'submitted' ? t('이번 달 정산 제출함', 'This month’s claim is in') : c.time === 'monthend' ? t('정산 마감 이틀 전 · 미제출 2건', 'Closing in 2 days · 2 not submitted') : t('이번 달 사용 3건 · 미제출 2건', '3 this month · 2 not submitted')),
    badge: (c) => (state.expense === 'submitted' ? t('제출함', 'Sent') : c.time === 'monthend' ? 'D-2' : ''),
    items: () => [t('택시 · 12월 3일 · 영수증 있음', 'Taxi · Dec 3 · receipt attached'), t('점심 회의 · 12월 8일 · 영수증 없음', 'Lunch meeting · Dec 8 · no receipt')],
    words: /경비|정산|영수증|expense|receipt/i,
  },
  onboarding: {
    label: () => t('온보딩', 'Onboarding'),
    summary: (c) => (c.persona === 'newcomer' ? t('체크리스트 3 / 8 완료', 'Checklist 3 of 8 done') : t('완료', 'Complete')),
    badge: (c) => (c.persona === 'newcomer' ? '3/8' : ''),
    items: () => [t('다음: 보안 교육 수강 (20분)', 'Next: security training (20 min)'), t('다음: 장비 수령 확인', 'Next: confirm equipment pickup'), t('다음: 팀 소개 문서 읽기', 'Next: read the team intro')],
    words: /온보딩|입사|처음|onboard|new here|getting started/i,
  },
  team: {
    label: () => t('팀 현황', 'Team status'),
    summary: (c) => (c.persona === 'lead' ? t('오늘 휴가 2명 · 지연 과제 1건', '2 out today · 1 task late') : t('오늘 휴가 2명', '2 out today')),
    badge: () => '',
    items: () => [t('휴가: 김OO, 최OO', 'Out: J. K., H. C.'), t('지연: 데이터 이관 (이틀 지남)', 'Late: data migration (2 days over)'), t('이번 주 마감 과제 4건', '4 tasks due this week')],
    words: /팀|현황|team|status/i,
  },
  notice: {
    label: () => t('공지', 'Notices'),
    summary: () => t('새 공지 2건', '2 new notices'),
    badge: () => '2',
    items: () => [t('연말 휴무 안내', 'Year-end closure'), t('보안 점검 일정', 'Security check schedule')],
    words: /공지|안내|notice|announce/i,
  },
};

// How much each widget matters to each kind of visitor, before anything else is known.
const BASE = {
  member: { approval: 4, leave: 3, meeting: 5, report: 5, expense: 3, onboarding: 0, team: 2, notice: 2 },
  lead: { approval: 6, leave: 2, meeting: 5, report: 3, expense: 2, onboarding: 0, team: 6, notice: 2 },
  newcomer: { approval: 1, leave: 2, meeting: 3, report: 1, expense: 1, onboarding: 7, team: 4, notice: 4 },
};
const WHO = { member: () => t('팀원', 'a team member'), lead: () => t('팀장', 'a team lead'), newcomer: () => t('신규 입사자', 'new here') };

function rank(c, intent) {
  const score = (id) => (BASE[c.persona][id] || 0)
    + (c.last === id && !(id === 'leave' && state.leave === 'submitted') ? 5 : 0)
    + (c.time === 'morning' && id === 'meeting' ? 2 : 0)
    + (c.time === 'monthend' && id === 'expense' ? 5 : 0)
    + (intent === id ? 20 : 0);
  return Object.keys(WIDGETS).map((id) => ({ id, score: score(id) })).filter((w) => w.score > 0).sort((a, b) => b.score - a.score);
}

function why(c, intent, top) {
  const label = WIDGETS[top].label();
  if (intent) return t(`${label}부터 볼 수 있게 맨 위로 올렸어요. 나머지는 관련 있는 순서로 다시 놓았어요.`, `${label} is now on top. The rest is reordered by how related it is.`);
  if (c.last === top) return t(`지난번에 ${label} 작업을 하다 나가셔서 이어서 할 수 있게 맨 위에 두었어요.`, `You left ${label} unfinished last time, so it is on top to pick up where you stopped.`);
  if (c.time === 'monthend' && top === 'expense') return t('월말 정산 마감이 이틀 남아 경비를 맨 위에 두었어요.', 'Expenses close in two days, so they are on top.');
  if (c.persona === 'newcomer') return t('입사 첫 주라 온보딩을 맨 위에 두고, 자주 쓰지 않을 메뉴는 작게 줄였어요.', 'It is your first week, so onboarding is on top and the menus you will rarely need are small.');
  if (c.persona === 'lead') return t('승인을 기다리는 문서와 팀 현황을 먼저 볼 수 있게 놓았어요.', 'Documents waiting for you and the team status come first.');
  return t('오늘 회의와 이번 주 마감을 먼저 볼 수 있게 놓았어요.', 'Today’s meeting and this week’s deadlines come first.');
}

// ── Task screens ──────────────────────────────────────────────────────────────
// A task screen is built around one menu and pulls in the other menus it needs as cards.
// A card that comes from a menu keeps that menu's role, so the tile on the home morphs into the card.
const card = (id, title, body, acts = []) => ({ type: 'Card', role: `w-${id}`, props: { title: `${WIDGETS[id].label()} · ${title}`, body, actions: acts } });
const HOME = () => t('처음으로', 'Home');

const TASKS = {
  meeting: (c) => ({
    summary: t('주간 회의 · 오늘 14:00 · 회의실 B · 50분', 'Weekly sync · today 14:00 · Room B · 50 min'),
    why: t('회의 준비에 필요한 것만 모았어요. 주간 보고 초안과 팀 현황을 함께 가져왔어요.', 'Only what the meeting needs. Your weekly report draft and the team status came along.'),
    blocks: [
      { type: 'Checklist', props: { title: t('준비할 것', 'To prepare'), items: [
        { text: t('안건 3개 확인', 'Check the 3 agenda items'), done: true },
        { text: t('3분기 지표 자료 1장 만들기', 'Make one page of Q3 metrics'), done: false },
        { text: t('지난 회의에서 맡은 일 2건 정리', 'Wrap up your 2 action items from last time'), done: false },
      ] } },
      { type: 'Cards', children: [
        card('report', t('초안이 60% 작성돼 있어요', 'the draft is 60% written'), t('이번 주 한 일 3개가 적혀 있어요. 회의 자료로 그대로 쓸 수 있어요.', 'Three items for this week are written. It can be used as the meeting material as it is.'), [WIDGETS.report.label()]),
        card('team', t('참석자 6명 중 2명 휴가', '2 of 6 attendees are out'), t('김OO, 최OO · 안건 2의 담당자가 자리에 없어요. 안건 순서를 바꾸는 게 좋아요.', 'J. K. and H. C. · the owner of agenda item 2 is away. Consider reordering the agenda.')),
        ...(c.persona === 'lead' && pending() ? [card('approval', t('회의 전에 볼 문서가 있어요', 'something to decide before the meeting'), t(`기다리는 문서 ${pending()}건 · 외부 교육은 오늘 마감이에요.`, `${pending()} waiting · the external training is due today.`), [WIDGETS.approval.label()])] : []),
      ] },
      { type: 'Actions', props: { items: state.agendaSent ? [HOME()] : [t('안건을 참석자에게 보내기', 'Send the agenda to attendees'), HOME()] } },
    ],
    used: ['report', 'team', ...(c.persona === 'lead' && pending() ? ['approval'] : [])],
  }),
  leave: () => ({
    summary: t('남은 연차 12일 → 신청하면 9일', '12 days left → 9 after this request'),
    why: t('신청서를 미리 채우고, 그 기간에 걸리는 일을 확인했어요.', 'The request is filled in, and I checked what falls in those days.'),
    blocks: [
      { type: 'Fields', props: { items: [
        { label: t('기간', 'Dates'), value: t('12월 24일 ~ 26일 (3일)', 'Dec 24 – 26 (3 days)') },
        { label: t('사유', 'Reason'), value: t('개인 사유', 'Personal'), editable: true },
        { label: t('대리 업무자', 'Cover'), value: t('이OO (같은 과제 담당이라 추천)', 'S. L. (suggested: works on the same task)') },
      ] } },
      { type: 'Cards', children: [
        card('meeting', t('겹치는 회의 1건', '1 meeting overlaps'), t('12월 24일 10:00 월간 리뷰 · 신청하면 불참 알림을 함께 보내요.', 'Monthly review, Dec 24 10:00 · a decline is sent with the request.')),
        card('team', t('같은 기간 휴가 2명', '2 others are out those days'), t('남는 인원 4명 · 최소 인원 3명은 채워져요.', '4 people remain · the minimum of 3 is met.')),
        card('approval', t('결재선: 팀장 → 인사', 'route: team lead → HR'), t('보통 하루 안에 승인돼요.', 'Usually approved within a day.')),
      ] },
      { type: 'Actions', props: { items: [t('이대로 신청하기', 'Submit this request'), HOME()] } },
    ],
    used: ['meeting', 'team', 'approval'],
  }),
  approval: (c) => ({
    summary: WIDGETS.approval.summary(c),
    why: c.persona === 'lead' ? t('문서마다 확인할 점을 한 줄로 정리했어요. 여기서 바로 처리할 수 있어요.', 'Each document has the point to check in one line. You can decide right here.')
      : t('내가 올린 문서의 상태예요. 할 일이 있는 것부터 놓았어요.', 'The state of what you submitted, with the ones that need you first.'),
    blocks: [
      { type: 'Cards', children: docs().map((d) => ({ type: 'Card', role: `doc-${d.id}`, props: { title: d.title, meta: d.meta, body: d.body, actions: d.acts.map((a) => `${a}: ${d.title.split(' · ')[0]}`) } })) },
      ...(c.persona === 'lead' ? [{ type: 'Cards', children: [card('team', t('지연 과제 1건', '1 task is late'), t('데이터 이관이 이틀 지났어요. 장비 구매 문서와 관련 있어요.', 'The data migration is two days over. It is related to the equipment purchase.'))] }] : []),
      { type: 'Actions', props: { items: [HOME()] } },
    ],
    used: c.persona === 'lead' ? ['team'] : [],
  }),
  expense: (c) => ({
    summary: c.time === 'monthend' ? t('정산 마감 이틀 전 · 미제출 2건', 'Closing in 2 days · 2 not submitted') : t('이번 달 사용 3건 · 미제출 2건', '3 this month · 2 not submitted'),
    why: c.time === 'monthend' ? t('마감이 이틀 남아서 제출할 것부터 놓았어요. 영수증이 없는 건은 회의 기록에서 참석자를 찾아 두었어요.', 'Closing is two days away, so what has to be submitted comes first. For the one without a receipt I found the attendees in the meeting record.')
      : t('이번 달 쓴 것과 아직 제출하지 않은 것을 모았어요.', 'What you spent this month and what is not submitted yet.'),
    blocks: [
      { type: 'Meter', props: { label: t('이번 달 사용', 'Spent this month'), value: 42, max: 60, caption: t('42만 원 / 한도 60만 원', '$420 of a $600 allowance') } },
      { type: 'Checklist', props: { title: t('제출할 것', 'To submit'), items: [
        { text: t('택시 · 12월 3일 · 1만 8천 원 · 영수증 있음', 'Taxi · Dec 3 · $18 · receipt attached'), done: true },
        { text: t('점심 회의 · 12월 8일 · 6만 4천 원 · 영수증 없음', 'Lunch meeting · Dec 8 · $64 · no receipt'), done: false },
      ] } },
      { type: 'Cards', children: [
        card('meeting', t('12월 8일 점심 회의 기록', 'record of the Dec 8 lunch'), t('참석자 4명이 기록에 있어요. 영수증 대신 참석자 확인서로 낼 수 있어요.', 'Four attendees are on record. An attendee confirmation can stand in for the receipt.')),
        ...(c.persona !== 'lead' && pending() ? [card('approval', t('반려된 정산 1건', '1 claim was returned'), t('같은 점심 회의 건이에요. 여기서 함께 다시 올라가요.', 'It is the same lunch. It goes back together with this claim.'))] : []),
      ] },
      { type: 'Actions', props: { items: [t('정산 올리기', 'Submit the claim'), HOME()] } },
    ],
    used: ['meeting', ...(c.persona !== 'lead' && pending() ? ['approval'] : [])],
  }),
  report: () => ({
    summary: t('금요일 마감 · 초안 60%', 'Due Friday · draft 60% written'),
    why: t('이번 주 기록에서 초안을 채웠어요. 이슈 칸은 팀 현황의 지연 과제에서 가져왔어요.', 'The draft is filled in from this week’s records. The issue comes from the late task in the team status.'),
    blocks: [
      { type: 'Fields', props: { items: [
        { label: t('이번 주 한 일', 'Done this week'), value: t('지표 화면 개편, 데이터 이관 2차, 고객 인터뷰 3건', 'Metrics page redesign, data migration phase 2, 3 customer interviews'), editable: true },
        { label: t('다음 주 계획', 'Next week'), value: state.leave === 'submitted' ? t('내년 계획 초안 검토 (24일부터 휴가)', 'Review the draft plan for next year (out from the 24th)') : t('내년 계획 초안 검토', 'Review the draft plan for next year'), editable: true },
        { label: t('이슈', 'Issues'), value: t('데이터 이관 이틀 지연', 'Data migration is two days late') },
      ] } },
      { type: 'Cards', children: [
        card('meeting', t('오늘 14:00 회의에서 공유', 'shared at today’s 14:00 sync'), t('안건 1의 자료로 쓰여요. 회의 전에 내면 참석자가 미리 볼 수 있어요.', 'It is the material for agenda item 1. Sent before the meeting, attendees can read it first.')),
        card('team', t('지연 과제 1건', '1 task is late'), t('데이터 이관이 이틀 지났어요. 이슈 칸에 넣어 두었어요.', 'The data migration is two days over. It is in the issues field.')),
      ] },
      { type: 'Actions', props: { items: [t('보고 제출하기', 'Submit the report'), HOME()] } },
    ],
    used: ['meeting', 'team'],
  }),
  onboarding: () => ({
    summary: t('체크리스트 3 / 8 완료', 'Checklist 3 of 8 done'),
    why: t('이번 주 안에 끝내야 하는 것부터 놓았어요. 오늘 회의와 팀 소개를 함께 가져왔어요.', 'What has to be done this week comes first. Today’s meeting and the team intro came along.'),
    blocks: [
      { type: 'Checklist', props: { title: t('첫 주에 할 것', 'Your first week'), items: [
        { text: t('계정과 메일 설정', 'Set up account and mail'), done: true },
        { text: t('근로 계약서 서명', 'Sign the employment contract'), done: true },
        { text: t('사원증 발급', 'Get your badge'), done: true },
        { text: t('보안 교육 수강 (20분) · 이번 주 마감', 'Security training (20 min) · due this week'), done: false },
        { text: t('장비 수령 확인', 'Confirm equipment pickup'), done: false },
        { text: t('팀 소개 문서 읽기', 'Read the team intro'), done: false },
      ] } },
      { type: 'Cards', children: [
        card('meeting', t('오늘 14:00 첫 주간 회의', 'your first weekly sync, today 14:00'), t('회의실 B · 자기소개 1분을 준비하면 돼요.', 'Room B · prepare a one-minute introduction.')),
        card('team', t('멘토는 이OO', 'your mentor is S. L.'), t('오늘 자리에 있어요. 장비 수령을 함께 가 줄 수 있어요.', 'In the office today, and can go with you to pick up your equipment.')),
        card('notice', t('보안 점검 일정', 'security check schedule'), t('보안 교육을 마쳐야 점검 대상에서 빠져요.', 'Finishing the security training takes you off the check list.')),
      ] },
      { type: 'Actions', props: { items: [HOME()] } },
    ],
    used: ['meeting', 'team', 'notice'],
  }),
};

// Jobs that belong to no single menu. The screen is built from several menus at once.
const TODAY = {
  meeting: (c) => (c.time === 'morning' ? [t('14:00 주간 회의', 'the 14:00 weekly sync'), t('준비할 것 2건이 남아 있어요.', 'Two things are left to prepare.')] : null),
  approval: (c) => (!pending() ? null : c.persona === 'lead' ? [t(`문서 ${pending()}건`, `${pending()} documents`), t('외부 교육은 오늘 마감이에요.', 'The external training is due today.')] : [t('반려된 정산 1건', '1 returned claim'), t('영수증만 붙이면 다시 올릴 수 있어요.', 'Attach the receipt and it can go back.')]),
  expense: (c) => (state.expense === 'submitted' ? null : c.time === 'monthend' ? [t('마감 이틀 전', 'closing in 2 days'), t('미제출 2건을 오늘 올리는 게 좋아요.', 'Best to submit the 2 open items today.')] : null),
  report: (c) => (state.report === 'submitted' || c.persona === 'newcomer' ? null : [t('금요일 마감', 'due Friday'), c.last === 'report' ? t('초안이 60% 작성돼 있어요.', 'The draft is 60% written.') : t('이번 주 기록으로 초안을 채울 수 있어요.', 'The draft can be filled in from this week’s records.')]),
  leave: (c) => (c.last === 'leave' && state.leave !== 'submitted' ? [t('작성하던 신청서', 'your draft request'), t('사유만 적으면 올릴 수 있어요.', 'Only the reason is missing.')] : null),
  onboarding: (c) => (c.persona === 'newcomer' ? [t('보안 교육 20분', 'security training, 20 min'), t('이번 주 안에 들어야 해요.', 'It has to be done this week.')] : null),
  team: (c) => (c.persona === 'lead' ? [t('지연 과제 1건', '1 late task'), t('데이터 이관이 이틀 지났어요.', 'The data migration is two days over.')] : null),
};
const SPECIAL = {
  today: (c) => {
    const picks = rank(c, null).map((w) => ({ id: w.id, line: TODAY[w.id]?.(c) })).filter((w) => w.line).slice(0, 4);
    return {
      title: t('오늘 할 일', 'Today'),
      subtitle: t(`${WHO[c.persona]()} · ${c.time === 'morning' ? '평일 아침' : '월말'} 기준으로 ${picks.length}가지`, `${picks.length} things for ${WHO[c.persona]()} on ${c.time === 'morning' ? 'a weekday morning' : 'a month-end day'}`),
      why: t('메뉴마다 오늘 걸려 있는 일을 확인해서, 급한 순서로 골랐어요.', 'I checked what each menu has for today and picked by urgency.'),
      blocks: [{ type: 'Cards', children: picks.map((w) => card(w.id, w.line[0], w.line[1], [WIDGETS[w.id].label()])) }, { type: 'Actions', props: { items: [HOME()] } }],
      used: picks.map((w) => w.id),
    };
  },
  trip: () => ({
    title: t('부산 출장 · 12월 21일 ~ 23일', 'Trip to Busan · Dec 21 – 23'),
    subtitle: t('출장 신청서를 미리 채웠어요', 'The travel request is filled in'),
    why: t('출장에는 메뉴가 따로 없어서, 관련된 메뉴에서 필요한 것을 모아 한 화면으로 만들었어요.', 'There is no menu for travel, so this screen gathers what it needs from the menus it touches.'),
    blocks: [
      { type: 'Fields', props: { items: [
        { label: t('목적', 'Purpose'), value: t('고객사 방문', 'Customer visit'), editable: true },
        { label: t('기간', 'Dates'), value: t('12월 21일 ~ 23일 (2박 3일)', 'Dec 21 – 23 (2 nights)') },
        { label: t('교통 · 숙소', 'Travel · stay'), value: t('KTX 왕복 · 숙소 2박', 'Return train · 2 hotel nights') },
        { label: t('예상 경비', 'Estimated cost'), value: t('38만 원', '$380') },
      ] } },
      { type: 'Cards', children: [
        card('meeting', t('겹치는 회의 1건', '1 meeting overlaps'), t('12월 22일 14:00 주간 회의 · 신청하면 불참 알림을 함께 보내요.', 'Weekly sync, Dec 22 14:00 · a decline is sent with the request.')),
        card('expense', t('출장 경비 한도 50만 원', 'travel allowance $500'), t('예상 38만 원이라 한도 안이에요. 다녀온 뒤 정산이 자동으로 열려요.', 'The $380 estimate is within it. A claim opens automatically when you are back.')),
        card('approval', t('결재선: 팀장 → 재무', 'route: team lead → finance'), t('보통 이틀 안에 승인돼요.', 'Usually approved within two days.')),
        ...(state.leave === 'submitted' ? [card('leave', t('출장 다음 날부터 휴가', 'time off starts the day after'), t('12월 24일부터 휴가라서 복귀 없이 이어져요. 인수인계를 출장 전에 해 두세요.', 'You are out from Dec 24, so there is no day back in between. Hand over before the trip.'))] : []),
      ] },
      { type: 'Actions', props: { items: state.trip === 'submitted' ? [HOME()] : [t('출장 신청 올리기', 'Submit the travel request'), HOME()] } },
    ],
    used: ['meeting', 'expense', 'approval', ...(state.leave === 'submitted' ? ['leave'] : [])],
  }),
};
const SPECIAL_WORDS = { trip: /출장|business trip|\btrip\b|travel to|fly to/i, today: /오늘.*뭐부터|급한|우선|오늘 할 일|what.*(first|today)|urgent|priorit/i };
// A job that is already finished in this visit does not open again.
const finished = (id) => (id === 'leave' && state.leave === 'submitted') || (id === 'expense' && state.expense === 'submitted') || (id === 'report' && state.report === 'submitted');

// Sentences this visitor might say now, most useful first. The page offers them next to the ask box.
export function sentences() {
  const c = context;
  const SAY = {
    today: t('오늘 뭐부터 하면 돼?', 'What should I do first today?'), meeting: t('오후 회의 준비해야 해', 'I need to prepare for the afternoon meeting'),
    leave: t('크리스마스에 휴가 쓰고 싶어', 'I want Christmas off'), trip: t('다음 주에 부산 출장 가야 해', 'I have to travel to Busan next week'),
    expense: t('이번 달 경비 정산해야 해', 'I need to file this month’s expenses'), report: t('주간 보고 써야 해', 'I have to write the weekly report'),
    approval: c.persona === 'lead' ? t('결재할 문서 있어?', 'Anything waiting for my approval?') : t('내가 올린 결재 어떻게 됐어?', 'What happened to my approval requests?'),
    onboarding: t('처음 왔는데 뭐부터 해야 해?', 'I am new here. Where do I start?'),
  };
  const order = c.persona === 'newcomer' ? ['onboarding', 'today', 'meeting', 'leave']
    : [...(c.time === 'monthend' ? ['expense'] : []), 'today', ...(c.persona === 'lead' ? ['approval', 'meeting'] : ['meeting', 'report']), 'leave', 'trip', ...(c.time === 'monthend' ? [] : ['expense']), ...(c.persona === 'lead' ? ['report'] : ['approval'])];
  return order.filter((id) => !finished(id) && !(id === 'trip' && state.trip === 'submitted')).map((id) => SAY[id]);
}

// What the buttons on a task screen do. Returns the task to stay on, or null to go home.
function act(said) {
  state.notice = '';
  const doc = docs().find((d) => d.acts.some((a) => said === `${a}: ${d.title.split(' · ')[0]}`));
  if (doc) {
    const verb = said.split(':')[0];
    state.docs = docs().filter((d) => d !== doc);
    const name = doc.title.split(' · ')[0], left = t(`남은 문서 ${pending()}건.`, `${pending()} left.`);
    state.notice = context.persona === 'lead' ? t(`${name}: ${verb} 처리했어요. ${left}`, `${name}: ${verb.toLowerCase()} done. ${left}`)
      : t(`${name}: 영수증을 붙여 다시 올렸어요. ${left}`, `${name}: resubmitted with the receipt. ${left}`);
    return 'approval';
  }
  if (/이대로 신청하기|submit this request/i.test(said)) {
    state.leave = 'submitted';
    state.notice = t('휴가 신청을 올렸어요. 겹치는 회의에는 불참 알림을 보냈고, 진행 상황은 결재에서 볼 수 있어요.', 'The time-off request is submitted. The overlapping meeting got a decline, and progress shows under Approvals.');
    return null;
  }
  if (/정산 올리기|submit the claim/i.test(said)) {
    state.expense = 'submitted';
    state.notice = t('이번 달 정산을 올렸어요. 점심 회의 건은 참석자 확인서를 붙였어요.', 'This month’s claim is submitted. The lunch went in with an attendee confirmation.');
    return null;
  }
  if (/보고 제출하기|submit the report/i.test(said)) {
    state.report = 'submitted';
    state.notice = t('주간 보고를 제출했어요. 오늘 회의 참석자에게도 공유했어요.', 'The weekly report is submitted and shared with today’s meeting attendees.');
    return null;
  }
  if (/출장 신청 올리기|submit the travel request/i.test(said)) {
    state.trip = 'submitted';
    state.notice = t('출장 신청을 올렸어요. 겹치는 회의에는 불참 알림을 보냈고, 진행 상황은 결재에서 볼 수 있어요.', 'The travel request is submitted. The overlapping meeting got a decline, and progress shows under Approvals.');
    return null;
  }
  if (/안건을 참석자에게 보내기|send the agenda/i.test(said)) {
    state.agendaSent = true;
    state.notice = t('참석자 6명에게 안건을 보냈어요.', 'The agenda went to the 6 attendees.');
    return 'meeting';
  }
  return undefined;
}

const compose = (said) => composeWith(said, said ? act(said) : (state.notice = '', undefined));
function composeWith(said, acted) {
  const c = context;
  const intent = acted !== undefined ? acted
    : said ? (Object.keys(SPECIAL_WORDS).find((id) => SPECIAL_WORDS[id].test(said)) || Object.keys(WIDGETS).find((id) => WIDGETS[id].words.test(said) || said === WIDGETS[id].label())) : null;
  const order = rank(c, SPECIAL[intent] ? null : intent);
  const ask = { type: 'Input', role: 'ask', props: { placeholder: t('예: 오후 회의 준비해야 해 · 크리스마스에 휴가 쓰고 싶어', 'e.g. I need to prepare for the afternoon meeting · I want Christmas off') } };
  const note = state.notice ? [{ type: 'Notice', props: { text: state.notice } }] : [];

  if (SPECIAL[intent]) {
    const job = SPECIAL[intent](c);
    const others = order.filter((w) => !job.used.includes(w.id));
    return { id: `${c.persona}-${intent}-${state.trip}-${state.leave}`, transition: 'swap', blocks: [
      ...note,
      { type: 'Title', role: 'title', props: { title: job.title, subtitle: job.subtitle } },
      { type: 'Answer', props: { text: job.why } },
      ...job.blocks,
      { type: 'Tiles', children: others.map((w) => ({ type: 'Tile', role: `w-${w.id}`, props: { label: WIDGETS[w.id].label(), summary: WIDGETS[w.id].summary(c), badge: WIDGETS[w.id].badge(c), size: 's', say: WIDGETS[w.id].label() } })) },
      ask,
    ] };
  }

  if (intent && TASKS[intent] && !finished(intent) && !(intent === 'onboarding' && c.persona !== 'newcomer')) {
    const d = WIDGETS[intent], task = TASKS[intent](c);
    const others = order.filter((w) => w.id !== intent && !task.used.includes(w.id));
    return { id: `${c.persona}-task-${intent}-${pending()}-${state.agendaSent}`, transition: 'swap', blocks: [
      ...note,
      { type: 'Focus', role: `w-${intent}`, props: { label: d.label(), summary: task.summary, badge: d.badge(c) } },
      { type: 'Answer', props: { text: task.why } },
      ...task.blocks,
      { type: 'Tiles', children: others.map((w) => ({ type: 'Tile', role: `w-${w.id}`, props: { label: WIDGETS[w.id].label(), summary: WIDGETS[w.id].summary(c), badge: WIDGETS[w.id].badge(c), size: 's', say: WIDGETS[w.id].label() } })) },
      ask,
    ] };
  }

  // The top widget opens up only when there is a reason to: something said, something unfinished, or a deadline.
  const open = intent || (c.last !== 'none' && order[0].id === c.last && !(c.last === 'leave' && state.leave === 'submitted')) || (c.time === 'monthend' && order[0].id === 'expense') || c.persona === 'newcomer';
  const top = order[0].id;
  const rest = open ? order.slice(1) : order;
  const tile = (w, i) => {
    const d = WIDGETS[w.id];
    return { type: 'Tile', role: `w-${w.id}`, props: { label: d.label(), summary: d.summary(c), badge: d.badge(c), size: i < 2 ? 'm' : 's', say: d.label() } };
  };
  const blocks = [
    ...note,
    { type: 'Title', role: 'title', props: {
      title: c.time === 'morning' ? t('좋은 아침이에요', 'Good morning') : t('월말이에요', 'It is month end'),
      subtitle: t(`${WHO[c.persona]()}으로 접속 · 화면은 접속할 때마다 다시 짜여요`, `Signed in as ${WHO[c.persona]()} · this screen is composed on every visit`) } },
  ];
  if (said && !intent && acted === undefined) blocks.push({ type: 'Bubble', props: { text: said } }, { type: 'Answer', props: { text: t('이 샘플에는 그 요청에 맞는 메뉴가 없어요. 지금 상황에 맞는 순서로 보여 드릴게요.', 'This sample has no menu for that. Here is the order that fits your situation.') } });
  else blocks.push({ type: 'Answer', props: { text: why(c, intent, top) } });
  if (open) {
    const d = WIDGETS[top];
    blocks.push({ type: 'Focus', role: `w-${top}`, props: { label: d.label(), summary: d.summary(c), badge: d.badge(c), items: d.items(c) } });
  }
  blocks.push({ type: 'Tiles', children: rest.map(tile) });
  const chips = rest.slice(0, 3).map((w) => WIDGETS[w.id].label());
  blocks.push({ type: 'Chips', role: 'next', props: { items: open ? [...chips, t('처음으로', 'Home')] : chips } });
  blocks.push(ask);
  return { id: `${c.persona}-${c.last}-${c.time}-${intent || 'home'}-${state.leave}-${pending()}`, transition: 'swap', blocks };
}

export const respond = mockAgent((said) => compose(/^(처음으로|home)$/i.test(said) ? '' : said));

// ── A real model as the composer ──────────────────────────────────────────────
// The app keeps the data and carries out the actions; the model only decides what the screen is.
// facts() is everything the model is given. Nothing here names a layout.
export function facts() {
  const c = context;
  const name = (d) => d.title.split(' · ')[0];
  return {
    language: lang === 'ko' ? 'Korean' : 'English',
    visitor: {
      role: WHO[c.persona](),
      leftUnfinished: WIDGETS[c.last] ? WIDGETS[c.last].label() : null,
      when: c.time === 'morning' ? t('평일 아침', 'a weekday morning') : t('월말', 'month end'),
    },
    menus: Object.keys(WIDGETS).filter((id) => BASE[c.persona][id] > 0)
      .map((id) => ({ role: `w-${id}`, label: WIDGETS[id].label(), summary: WIDGETS[id].summary(c), badge: WIDGETS[id].badge(c), details: WIDGETS[id].items(c) })),
    documents: docs().map((d) => ({ role: `doc-${d.id}`, title: d.title, meta: d.meta, body: d.body, actions: d.acts.map((a) => `${a}: ${name(d)}`) })),
    knowledge: [
      t('회의: 주간 회의는 오늘 14:00, 회의실 B, 50분. 안건 3개. 참석자 6명 중 김OO, 최OO가 휴가이고 안건 2의 담당자가 자리에 없음.', 'Meeting: the weekly sync is today at 14:00 in Room B, 50 minutes, 3 agenda items. 2 of the 6 attendees (J. K., H. C.) are out, and the owner of agenda item 2 is away.'),
      t('회의 준비: 안건 3개 확인(끝남), 3분기 지표 자료 1장 만들기(안 함), 지난 회의에서 맡은 일 2건 정리(안 함).', 'Meeting preparation: check the 3 agenda items (done), make one page of Q3 metrics (not done), wrap up 2 action items from last time (not done).'),
      state.agendaSent ? t('안건은 이미 참석자에게 보냈음.', 'The agenda has already been sent to the attendees.') : t('안건은 아직 참석자에게 보내지 않았음.', 'The agenda has not been sent to the attendees yet.'),
      t('주간 보고: 초안이 60% 작성돼 있고 이번 주 한 일 3개가 적혀 있음. 회의 자료로 그대로 쓸 수 있음.', 'Weekly report: the draft is 60% written with three items for this week. It can be used as meeting material as it is.'),
      state.leave === 'submitted'
        ? t('휴가: 12월 24일 ~ 26일 신청을 이미 올렸고 승인 대기 중. 다시 신청할 수 없음.', 'Time off: the request for Dec 24 – 26 is already submitted and waiting for approval. It cannot be submitted again.')
        : t('휴가: 남은 연차 12일. 12월 24일 ~ 26일(3일)을 쓰면 9일 남음. 12월 24일 10:00 월간 리뷰와 겹치고, 신청하면 불참 알림이 함께 나감. 같은 기간 휴가자 2명, 남는 인원 4명, 최소 인원 3명. 결재선은 팀장 → 인사, 보통 하루 안에 승인. 대리 업무자는 같은 과제를 하는 이OO를 추천. 사유는 방문자가 적음(기본값: 개인 사유).',
          'Time off: 12 days left; taking Dec 24 – 26 (3 days) leaves 9. It overlaps the monthly review on Dec 24 at 10:00, and a decline is sent with the request. 2 others are out those days, 4 people remain, the minimum is 3. Route: team lead → HR, usually within a day. Suggested cover: S. L., who works on the same task. The reason is typed by the visitor (default: Personal).'),
      t('팀: 데이터 이관 과제가 이틀 지연됐고 장비 구매 문서와 관련 있음.', 'Team: the data migration task is two days late and is related to the equipment purchase document.'),
    ],
    actions: [
      ...(state.agendaSent ? [] : [{ text: t('안건을 참석자에게 보내기', 'Send the agenda to attendees'), does: 'sends the meeting agenda to the 6 attendees' }]),
      ...(state.leave === 'submitted' ? [] : [{ text: t('이대로 신청하기', 'Submit this request'), does: 'submits the time-off request for Dec 24 – 26' }]),
    ],
    notice: state.notice,
    home: HOME(),
  };
}

// respond() with a model behind it. The page posts the facts to the local server (examples/llm/server.js),
// which holds the key. If the call fails, the rule-based composer answers and says so on the screen.
export function modelAgent({ url = '/api/workspace', fetch: post = globalThis.fetch } = {}) {
  let current = null;
  return async (said, { roles = true } = {}) => {
    const home = !said || /^(처음으로|home)$/i.test(said);
    const acted = home ? (state.notice = '', undefined) : act(said);
    const event = home ? 'The visitor arrived at, or returned to, the home.'
      : acted === null ? `The visitor pressed "${said}" and it was carried out (see notice). Show the home again.`
      : acted !== undefined ? `The visitor pressed "${said}" and it was carried out (see notice). Stay on the ${WIDGETS[acted].label()} job.`
      : `The visitor said or pressed: ${said}`;
    let spec;
    try {
      const res = await post(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...facts(), current, event }) });
      const body = await res.json().catch(() => ({ error: t(`모델 서버가 아님 (HTTP ${res.status}). npm run dev:llm 으로 연 주소에서 열어 주세요`, `not the model server (HTTP ${res.status}). Open the address printed by npm run dev:llm`) }));
      if (!res.ok || !body.spec) throw new Error(body.error || `HTTP ${res.status}`);
      spec = body.spec;
    } catch (error) {
      spec = composeWith(home ? '' : said, acted);
      const failed = { type: 'Notice', props: { text: t(`모델 호출에 실패해서 규칙으로 짠 화면이에요. (${error.message})`, `The model call failed, so this screen was composed by rules. (${error.message})`) } };
      spec = { ...spec, blocks: [failed, ...spec.blocks] };
    }
    current = spec;
    return roles ? spec : { ...spec, blocks: stripRoles(spec.blocks) };
  };
}
