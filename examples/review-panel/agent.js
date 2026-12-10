// Mock answers for the panel. All numbers and rows are made up. English and Korean (?lang=ko).
import { mockAgent } from '../shared/mock.js';
import { t } from '../shared/i18n.js';

const ASK = { type: 'Input', role: 'ask', props: { placeholder: t('예: 지금 뭘 먼저 해야 할까요?', 'e.g. What should I do first?') } };
const SAY = {
  review: t('제출된 행 훑어보기', 'Review submitted rows'),
  first: t('지금 뭘 먼저 해야 할까요?', 'What should I do first?'),
  remind: t('리마인드는 언제 나가나요?', 'When do reminders go out?'),
  others: t('다른 지적 보기', 'Other findings'),
  questions: t('되물을 질문 만들기', 'Draft follow-up questions'),
  home: t('처음으로', 'Start over'),
  details: t('자세히', 'details'),
};
const HOME_CHIPS = [SAY.review, SAY.first, SAY.remind];

const ISSUES = [
  { id: 'r3', row: t('3행', 'Row 3'), field: t('노트북 수량', 'Laptop count'), note: t('지난 분기의 약 10배예요', 'About 10× last quarter'),
    detail: t('3행에 노트북이 480대로 적혀 있어요. 같은 팀의 지난 분기 값은 47대였고, 다른 제출값의 가운데 값은 52대예요. 자릿수를 하나 더 적었을 가능성이 있어요.',
      'Row 3 lists 480 laptops. The same team reported 47 last quarter, and the median of the other submissions is 52. An extra digit may have been typed.'),
    stats: [{ label: t('이번 값', 'This value'), value: '480' }, { label: t('지난 분기', 'Last quarter'), value: '47' }, { label: t('다른 제출의 가운데 값', 'Median of others'), value: '52' }] },
  { id: 'r7', row: t('7행', 'Row 7'), field: t('구매 금액', 'Purchase cost'), note: t('원이 아니라 천 원 단위로 적은 것 같아요', 'Looks like cents, not dollars'),
    detail: t('7행의 금액이 다른 행보다 약 1,000배 작아요. 천 원 단위로 적었을 가능성이 있어요. 1,000을 곱하면 다른 팀과 비슷한 수준이에요.',
      'The cost in row 7 is about 100× larger than in the other rows. It may have been entered in cents. Divided by 100 it is in the usual range.'),
    stats: [{ label: t('적힌 값', 'Entered'), value: t('12,840', '1,284,000') }, { label: t('1,000을 곱하면', 'Divided by 100'), value: t('1,284만 원', '$12,840') }, { label: t('다른 제출의 범위', 'Range of others'), value: t('800만 ~ 2,100만 원', '$8,000 – $21,000') }] },
  { id: 'r9', row: t('9행', 'Row 9'), field: t('영수증 첨부', 'Receipt attachment'), note: t('첨부가 비어 있어요', 'The attachment is missing'),
    detail: t('9행은 값은 모두 적혀 있지만 영수증 파일이 없어요. 이 취합은 영수증 첨부가 필수예요.', 'Row 9 has every value filled in but no receipt file. This collection requires a receipt.'),
    stats: [{ label: t('적힌 항목', 'Filled in'), value: '6 / 7' }, { label: t('빠진 항목', 'Missing'), value: t('영수증 첨부', 'Receipt attachment') }] },
];
const issueSay = (i) => `${i.row} · ${i.field}: ${SAY.details}`;
const issueBlock = (i) => ({ type: 'Issue', role: `issue-${i.id}`, props: { row: i.row, field: i.field, note: i.note, say: issueSay(i) } });

const asked = (said, answer, rest) => [{ type: 'Bubble', props: { text: said } }, { type: 'Answer', props: { text: answer } }, ...rest, ASK];

const SCREENS = {
  home: () => ({
    id: 'home', transition: 'back',
    blocks: [
      { type: 'Title', role: 'title', props: { title: t('도우미에게 묻기', 'Ask the assistant'), subtitle: t('모인 데이터와 진행 상황을 물어볼 수 있어요', 'About the submitted data and the progress of this collection') } },
      { type: 'Chips', role: 'next', props: { items: HOME_CHIPS } },
      ASK,
    ],
  }),
  review: (said) => ({
    id: 'review', transition: said === SAY.others ? 'back' : 'expand',
    blocks: asked(SAY.review, t('제출된 12건을 훑어봤어요. 9건은 눈에 띄는 문제가 없고, 3건에서 확인할 점을 찾았어요.', 'I went through the 12 submitted rows. Nine look fine, and three have something to check.'), [
      { type: 'Issues', children: ISSUES.map(issueBlock) },
      { type: 'Chips', role: 'next', props: { items: [SAY.questions, SAY.home] } },
    ]),
  }),
  issue: (said) => {
    const i = ISSUES.find((x) => said.startsWith(x.row)) || ISSUES[0];
    return {
      id: `issue-${i.id}`, transition: 'drill',
      blocks: [
        { type: 'Focus', role: `issue-${i.id}`, props: { title: `${i.row} · ${i.field}`, subtitle: i.note } },
        { type: 'Answer', props: { text: i.detail } },
        { type: 'Stats', props: { items: i.stats } },
        { type: 'Links', props: { items: ['table', 'message'] } },
        { type: 'Chips', role: 'next', props: { items: [SAY.others, SAY.home] } },
        ASK,
      ],
    };
  },
  first: (said) => ({
    id: 'first', transition: 'expand',
    blocks: asked(said, t('마감이 이틀 남았고 8명이 아직 내지 않았어요. 그중 5명은 안내 메일을 연 기록이 없어요. 먼저 그 5명에게 연락이 닿았는지 확인해 보세요.',
      'The deadline is in two days and 8 people have not submitted. Five of them have not opened the invitation. Check first whether it reached those five.'), [
      { type: 'Stats', props: { items: [{ label: t('대상자', 'Invited'), value: t('20명', '20') }, { label: t('제출', 'Submitted'), value: t('12명', '12') }, { label: t('미제출', 'Not yet'), value: t('8명', '8') }, { label: t('마감까지', 'Deadline in'), value: t('2일', '2 days') }] } },
      { type: 'Links', props: { items: ['people', 'reminders'] } },
      { type: 'Chips', role: 'next', props: { items: [SAY.review, SAY.remind, SAY.home] } },
    ]),
  }),
  remind: (said) => ({
    id: 'remind', transition: 'expand',
    blocks: asked(said, t('리마인드는 24시간마다 최대 3번, 근무 시간 안에서만 나가요. 다음 발송은 내일 오전 9시이고, 마감이 지나면 멈춰요.',
      'Reminders go out every 24 hours, at most three times, and only during working hours. The next one is tomorrow at 9:00. They stop after the deadline.'), [
      { type: 'Stats', props: { items: [{ label: t('간격', 'Interval'), value: t('24시간', '24 hours') }, { label: t('남은 횟수', 'Remaining'), value: t('2번', '2') }, { label: t('다음 발송', 'Next'), value: t('내일 09:00', 'Tomorrow 09:00') }] } },
      { type: 'Links', props: { items: ['reminders'] } },
      { type: 'Chips', role: 'next', props: { items: [SAY.first, SAY.home] } },
    ]),
  }),
  questions: (said) => ({
    id: 'questions', transition: 'expand',
    blocks: asked(said, t('세 건에 되물을 문장을 만들었어요. 3행: 노트북 수량이 지난 분기의 10배인데 자릿수를 확인해 주시겠어요? 7행: 금액 단위가 원이 맞는지 확인해 주시겠어요? 9행: 영수증 파일을 첨부해 주시겠어요?',
      'Here is a question for each row. Row 3: the laptop count is 10× last quarter — could you check the digits? Row 7: is the cost in dollars? Row 9: could you attach the receipt?'), [
      { type: 'Links', props: { items: ['message'] } },
      { type: 'Chips', role: 'next', props: { items: [SAY.others, SAY.home] } },
    ]),
  }),
  unknown: (said) => ({
    id: 'unknown', transition: 'expand',
    blocks: asked(said, t('이 샘플에는 준비된 답이 없어요. 실제 도우미라면 현재 상태만 근거로 답하고, 모르면 모른다고 답해요.',
      'This sample has no prepared answer for that. A real assistant would answer from the current state only, and say so when it does not know.'), [
      { type: 'Chips', role: 'next', props: { items: HOME_CHIPS } },
    ]),
  }),
};

function pick(said) {
  if (!said || /^(start over|처음으로)$/i.test(said)) return 'home';
  if (/(details|자세히)$/i.test(said)) return 'issue';
  if (/review|other findings|훑어|다른 지적/i.test(said)) return 'review';
  if (/follow-up|되물을/i.test(said)) return 'questions';
  if (/first|먼저/i.test(said)) return 'first';
  if (/remind|리마인드/i.test(said)) return 'remind';
  return 'unknown';
}

export const respond = mockAgent((said) => SCREENS[pick(said)](said));
