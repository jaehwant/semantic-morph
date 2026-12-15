[English README](README.md)

# semantic-morph

[![npm](https://img.shields.io/npm/v/semantic-morph.svg)](https://www.npmjs.com/package/semantic-morph)
[![test](https://github.com/jaehwant/semantic-morph/actions/workflows/test.yml/badge.svg)](https://github.com/jaehwant/semantic-morph/actions/workflows/test.yml)
[![License](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)

**[라이브 데모](https://jaehwant.github.io/semantic-morph/ko/)** · [English demo](https://jaehwant.github.io/semantic-morph/)

**AI가 화면을 다시 구성해도, 그대로인 요소는 사라지지 않고 이동해야 합니다.**
semantic-morph는 AI가 만든 두 화면에서 같은 요소를 찾아 브라우저의 View Transitions API로 모핑하는 작은 매칭 레이어입니다.

![업무 홈: 입력한 문장에 맞는 화면이 블록 단위로 그려지고, 이전 화면의 메뉴가 새 화면으로 이동한다](docs/images/home.ko.gif)

<sub>[업무 홈 샘플](https://jaehwant.github.io/semantic-morph/examples/home/?lang=ko)을 Chrome에서 원래 속도로 녹화한 것입니다. 문장마다, 그리고 접속자의 상태마다 화면이 다르게 구성됩니다. 답이 도착하는 동안 화면이 그려지고, 메뉴는 자신을 대신할 블록이 도착할 때까지 제자리에 남습니다. 화면을 구성하는 부분과 답이 도착하는 속도는 모델 대신 규칙으로 흉내 낸 것입니다.</sub>

![업무 홈 화면이 다른 접속자에 맞게 다시 구성되고, 같은 메뉴가 새 위치로 이동한다](docs/images/hero.svg)

<sub>런타임이 하는 일을 그린 도식입니다. 아래 스크린샷은 실제로 실행한 샘플 화면입니다.</sub>

## 왜 필요한가

기존 앱에서는 사람이 전환을 하나하나 설계합니다. 이 카드가 저 제목이 된다는 식입니다. 모델이 접속자와 요청에 맞춰 화면을 구성하면 화면 수에 제한이 없어지고, 전환을 설계할 사람이 없습니다. 그래서 생성형 UI는 매번 화면 전체를 교체하고, 사용자는 화면을 처음부터 다시 읽게 됩니다.

| 매칭이 없을 때 | semantic-morph를 쓸 때 |
|---|---|
| 화면 전체가 교체됩니다 | 같은 의미의 요소가 새 위치와 크기로 이동합니다 |
| 누른 카드가 사라집니다 | 누른 카드가 열린 화면의 제목이 됩니다 |
| 모델이 답하는 동안 화면이 멈춥니다 | 이미 아는 정보로 만든 스켈레톤 화면으로 바로 넘어갑니다 |
| 모델이 붙인 식별자가 필요하고, 그 식별자는 가끔 틀립니다 | 식별자가 있으면 쓰고, 없으면 종류 · 텍스트 · 순서 · 누른 요소로 추론합니다 |

## 화면으로 보기

실제 모델이 쓴 화면을 녹화된 그대로 재생한 것입니다. 답이 스트리밍으로 올 때처럼 블록이 하나씩 그려지고, 이전 화면에 있던 요소가 이어집니다. [직접 해 보기](https://jaehwant.github.io/semantic-morph/examples/replay/?lang=ko)

![모델이 쓴 고객 지원 대화: 답마다 골격 화면이 먼저 나오고 블록이 하나씩 그려진다](docs/images/replay.ko.gif)

<sub>화면 내용은 모델의 출력 기록입니다. 블록이 도착하는 속도는 측정값이 아니라 가정한 값입니다(이 녹화는 초당 약 70토큰의 3배).</sub>

맨 위의 업무 홈은 할 일을 말하면 그 일을 처리하는 화면으로 바뀝니다. 필요한 메뉴가 카드로 함께 들어옵니다. 주간 보고는 회의 자료가 되고, 회의 일정은 휴가 신청의 일정 충돌 확인이 됩니다. 어느 한 메뉴에 속하지 않는 문장("다음 주에 부산 출장 가야 해")에는 여러 메뉴에서 필요한 것을 모은 화면이 나옵니다. 처리한 결과는 홈에 반영되고 이후 화면도 바꿉니다. [직접 해 보기](https://jaehwant.github.io/semantic-morph/examples/home/?lang=ko)

| "오후 회의 준비해야 해" | "크리스마스에 휴가 쓰고 싶어" |
|---|---|
| ![회의 준비 화면](docs/images/workspace-meeting.ko.jpg) | ![휴가 신청 화면](docs/images/workspace-leave.ko.jpg) |

홈 자체도 고정된 화면이 아닙니다. 접속자의 역할, 지난번에 하다 만 일, 시점에 따라 순서와 크기가 달라집니다.

| 팀원 · 평일 아침 | 팀장 · 휴가 신청 작성 중 · 월말 |
|---|---|
| ![팀원의 업무 홈](docs/images/workspace-member.ko.jpg) | ![팀장의 업무 홈](docs/images/workspace-lead.ko.jpg) |

같은 매칭으로 작업 공간 전체가 한 보기에서 다른 보기로 이동합니다. 업무 24건이 보드, 일정표, 표, 담당자별 보기 사이를 한꺼번에 옮겨 갑니다.

![프로젝트 관리 화면: 업무 24건이 보드에서 일정표, 표, 담당자별 보기로 한꺼번에 이동한다](docs/images/project.ko.gif)

<sub>[프로젝트 관리 샘플](https://jaehwant.github.io/semantic-morph/examples/project/?lang=ko)입니다. 모핑을 1.2초로 늦췄습니다.</sub>

| 기존 화면 안의 도우미 패널 | 지표 도우미 |
|---|---|
| ![도우미 패널](docs/images/review-panel.jpg) | ![지표 도우미](docs/images/dashboard.jpg) |

설치 없이 [라이브 데모](https://jaehwant.github.io/semantic-morph/ko/)에서 바로 볼 수 있고, `npm run dev`로 직접 실행할 수도 있습니다. 무엇을 눌러 볼지는 [examples/README.md](examples/README.md)(영어)에 있습니다.

> **상태: 1.0 이전.** npm에 [`semantic-morph`](https://www.npmjs.com/package/semantic-morph)와 [`semantic-morph-react`](https://www.npmjs.com/package/semantic-morph-react)로 올라가 있습니다. 1.0 전까지 API는 바뀔 수 있습니다.

```bash
npm install semantic-morph            # 코어
npm install semantic-morph-react      # 선택: React 어댑터
```

## 하는 일

- **연속된 두 화면의 요소를 매칭합니다.** `matchElements`는 이전 화면과 새 화면의 요소를 받아 어떤 것끼리 같은지 돌려줍니다.
- **role이 있어도, 없어도 동작합니다.** 모델이 두 화면에 같은 `role`을 붙였으면 그 요소를 연결합니다. 나머지는 컴포넌트 종류, 텍스트, 순서, 사용자가 방금 누른 요소로 추론합니다.
- **매칭된 쌍을 모핑합니다.** 작은 DOM 런타임과 React 어댑터가 쌍마다 같은 `view-transition-name`을 붙이고, 위치와 크기 이동은 브라우저가 처리합니다. 짝이 없는 요소는 CSS로 정의한 전환 의도(`drill`, `back`, `expand`, `swap`)를 따릅니다.
- **키보드 포커스를 유지합니다.** 화면이 바뀌면 DOM이 교체됩니다. 스테이지 안에 있던 포커스는 페이지 맨 위로 돌아가지 않고, 짝이 된 요소로 따라가거나 스테이지로 옮겨집니다.
- **대기 시간을 채웁니다.** `skeletonSpec`이 이미 아는 정보로 자리 표시 화면을 만들어, 모델이 응답하기 전에 화면이 먼저 움직입니다.
- **작습니다.** 코어는 의존성과 빌드 단계가 없는 순수 ESM입니다. 매칭 함수는 DOM이 없어도 동작합니다.

## 빠른 시작

```bash
npm run dev
```

그다음 http://localhost:5173 을 엽니다. 이 스크립트는 `python3 -m http.server`로 저장소를 정적 폴더로 제공하고, 첫 페이지는 `examples/`의 샘플 목록으로 이동합니다. 모핑은 View Transitions API를 지원하는 브라우저에서 보입니다. 지원하지 않는 브라우저에서는 애니메이션 없이 화면이 바뀝니다.

```bash
npm test
```

테스트는 Node 내장 테스트 러너(`node --test`)를 씁니다.

## 사용법

npm에서 `npm install semantic-morph`로 설치합니다(React는 `semantic-morph-react` 추가). 이 저장소 안에서는 같은 이름이 워크스페이스 `packages/core`와 `packages/react`로 연결됩니다.

### 코어: 매칭만 쓰기

```js
import { describeBlocks, matchElements, defaultCatalog, defaultTypePairs } from 'semantic-morph';

const prev = describeBlocks(prevSpec.blocks, defaultCatalog); // 화면 기술 → 매칭 대상 요소
const next = describeBlocks(nextSpec.blocks, defaultCatalog);
const { pairs, continuity } = matchElements(prev, next, { anchor: prev[2], typePairs: defaultTypePairs });
// pairs: [{ prev, next, how: 'explicit' | 'inferred', score }]
```

`anchor`는 이전 화면에서 사용자가 누른 요소입니다. `weights`와 `typePairs`는 선택 사항입니다. `similarity`도 선택 사항으로, 기본 글자 기반 텍스트 유사도를 대신할 함수 `(a, b) => 0..1`입니다(예: 뜻을 비교하는 함수). 후보 쌍마다 동기로 호출되므로 미리 계산해 둔 값을 찾아 돌려주도록 만듭니다.

### 코어: DOM 런타임

```js
import { createRuntime } from 'semantic-morph';
import 'semantic-morph/transitions.css'; // 또는 <link> 태그로 불러옵니다

const rt = createRuntime(document.getElementById('stage'), {
  onSay: async (text, sourceEl) => {
    // 서버가 모델에 물어(다음 절) 화면 기술을 돌려줍니다
    current = await fetch('/screen', { method: 'POST', body: JSON.stringify({ text, current }) }).then((r) => r.json());
    await rt.show(current, { source: sourceEl });
  },
  onRender: (spec, { pairs, continuity }) => {},
  // 선택: catalog, typePairs, weights, labels
});

let current = null;
rt.blockOf(element); // 그려진 요소 → 그 요소를 만든 블록
```

`createRuntime`은 따로 넘기지 않으면 `defaultCatalog`와 `defaultTypePairs`를 씁니다. `show(spec, { intent, source })`는 화면을 그리고 매칭된 요소를 모핑합니다. `intent`를 주면 `spec.transition` 대신 그 값을 씁니다. 화면이 바뀔 때 키보드 포커스가 스테이지 안에 있으면, 포커스가 있던 요소가 바뀐 요소로(짝이 없으면 스테이지로) 옮겨집니다. `keepFocus: false`로 끌 수 있습니다.

### 모델에 형식 알려 주기

```js
import { screenPrompt, screenSchema, userMessage } from 'semantic-morph/prompt';

const system = screenPrompt();  // 화면이 무엇인지, 쓸 수 있는 컴포넌트, role 쓰는 법
const schema = screenSchema();  // 화면 하나의 JSON 스키마. 모델의 구조화 출력 옵션에 넘깁니다
const user = userMessage({ text, current, brief: '주문 조회 앱' });
```

모두 문자열과 객체라서 JSON을 돌려줄 수 있는 모델이면 어디에나 쓸 수 있습니다. 카탈로그를 직접 만들었다면 두 함수에 `{ components }`를 넘깁니다. role을 가르치는 문단만 따로 쓰려면 `ROLE_GUIDE`를 가져옵니다. 실제 모델을 부르는 전체 코드는 [`examples/llm/generate.js`](examples/llm/generate.js)에 있습니다.

빌드와 모델 없이 바로 도는 HTML 파일 하나: [`examples/quickstart/index.html`](examples/quickstart/index.html). AI 코딩 에이전트는 [docs/agent-guide.md](docs/agent-guide.md)(영어)와 [llms.txt](llms.txt)에서 시작하면 됩니다.

### React

```jsx
import { MorphStage } from 'semantic-morph-react';
import { defaultTypePairs } from 'semantic-morph';
import 'semantic-morph/transitions.css';

const catalog = {
  Card: {
    component: ({ props, say, morph }) => (
      <button {...morph} onClick={(e) => say(props.say, e.currentTarget)}>{props.title}</button>
    ),
    text: (props) => props.title, // 매칭에 쓰는 대표 텍스트
  },
};

<MorphStage
  spec={spec}                 // 새 객체를 넘기면 현재 화면에서 모핑합니다
  source={pressedElement}     // 사용자가 누른 요소
  catalog={catalog}
  typePairs={defaultTypePairs}
  onSay={(text, sourceEl) => { /* 모델을 호출하고 setSpec */ }}
/>
```

카탈로그의 컴포넌트는 `morph`를 최상위 요소에 펼쳐 넣어야 합니다. 전체 API는 `packages/core/README.md`와 `packages/react/README.md`(영어)에 있습니다.

## 매칭 방식

`describeBlocks`는 화면 기술을 매칭 대상 요소 목록으로 펼칩니다. 카탈로그 항목에 `text()`가 있는 블록이 매칭 대상입니다. `text()`가 없는 컨테이너(`Grid` 등)는 자식 블록을 대신 내놓습니다. 요소마다 종류, 대표 텍스트, 0에서 1 사이의 상대 순서, 선택 사항인 role이 있습니다.

`matchElements`는 두 단계로 요소를 매칭합니다.

1. **명시적 role.** 새 화면에서 `role`이 있는 요소를, 이전 화면에서 같은 `role`을 가진 아직 쓰이지 않은 첫 요소와 연결합니다.
2. **추론 점수.** 남은 이전 요소와 새 요소의 모든 쌍에 점수를 매깁니다. `threshold`(0.5) 이상인 쌍만 남기고, 점수가 높은 순서로 1:1 배정합니다.

| 항목 | 기본 가중치 | 의미 |
|---|---|---|
| 종류 호환성 | `type: 0.45` | 같은 종류면 1. 한쪽이 `Skeleton` 자리 표시면 0.8. 그 외에는 `typePairs` 표의 값(예: `{ 'Card>Hero': 0.7 }`, 방향 무관). 값이 0인 쌍은 연결하지 않습니다. |
| 텍스트 유사도 | `text: 0.35` | 정규화한 텍스트의 글자 2-gram Dice 계수와 포함 점수 중 큰 값. |
| 순서 | `order: 0.2` | 1에서 화면 내 상대 위치의 차이를 뺀 값. |
| 누른 요소 | `anchor: +0.3` | 이전 요소가 사용자가 방금 누른 요소일 때 더합니다. |
| 종류가 하나뿐 | `unique: +0.05` | 두 요소의 종류가 같고 그 종류가 두 화면에 하나씩만 있을 때 더합니다. |

점수 위에 규칙 세 가지가 있습니다.

- **`minText` (0.6).** 추론 쌍의 텍스트 유사도가 이 값보다 낮으면 버립니다. 종류와 위치만 같다는 이유로 연결되는 것을 막습니다. 0으로 두면 꺼집니다. 누른 요소, `Skeleton` 자리 표시, slot 쌍은 예외입니다.
- **`slot`.** 입력창이나 추천 칩 줄처럼 내용이 바뀌어도 같은 자리인 종류는 카탈로그 항목에 `slot: true`를 둡니다. 같은 slot 종류의 두 요소는 `minText`를 적용하지 않습니다.
- **`anchorPromote` (켜짐).** 누른 요소는 호환되는 다른 종류도 종류 호환성 1로 계산합니다. 누른 카드는 보통 다른 카드가 아니라 다음 화면의 제목이 되기 때문입니다.

기본값은 `WEIGHTS`로 내보내며 `weights` 옵션으로 바꿀 수 있습니다. `matchElements` 자체에는 기본 `typePairs`가 없습니다. 기본 카탈로그용 표는 `defaultTypePairs`입니다.

결과에는 `continuity`(쌍의 수를 두 화면 중 적은 쪽의 요소 수로 나눈 값)도 들어 있습니다. 참고용 수치이며 품질 점수가 아닙니다. 잘못된 쌍도 이 값을 올리기 때문입니다.

## 화면 기술 형식

모델은 HTML이 아니라 JSON을 돌려줍니다.

```json
{
  "id": "qna",
  "transition": "drill",
  "blocks": [
    { "type": "Hero",  "role": "nav-qna",      "props": { "title": "Q&A" } },
    { "type": "Input", "role": "primaryInput", "props": { "placeholder": "질문을 입력하세요" } },
    { "type": "Grid",  "children": [
      { "type": "Card", "role": "faq-0", "props": { "title": "배송은 언제 오나요?" } }
    ] }
  ]
}
```

| 필드 | 의미 |
|---|---|
| `id` | 화면의 이름. |
| `transition` | 전환 의도: `drill`, `back`, `expand`, `swap`(기본값). 모델은 의도만 고릅니다. 애니메이션은 `packages/core/src/transitions.css`가 정합니다. |
| `blocks[].type` | 컴포넌트 카탈로그에 있는 종류. 카탈로그에 없는 종류의 블록은 그리지 않습니다. |
| `blocks[].role` | 선택 사항인 의미 식별자. 두 화면에서 role이 같으면 같은 요소입니다. 한 화면에 같은 role이 여러 번 나오면 첫 번째만 연결합니다. |
| `blocks[].props` | 컴포넌트 속성. |
| `blocks[].children` | 컨테이너의 자식 블록. |

기본 카탈로그(`defaultCatalog`)에는 `Hero`, `Input`, `Card`, `Grid`, `Chips`, `Bubble`, `Answer`, `List`, `Skeleton`이 있습니다. 직접 만든 카탈로그를 넘길 수 있습니다.

## 평가

실제 LLM이 만든 화면 96쌍으로 매칭을 채점했습니다. 48쌍은 role을 설명한 프롬프트로, 48쌍은 role을 전혀 언급하지 않은 프롬프트로 만들었습니다.

| 조건 | 화면 쌍 | 정밀도 | 재현율 |
|---|---|---|---|
| 모델이 붙인 role 사용 | 48 (role 안내) | 86.9% | 95.5% |
| role 제거, 추론만 | 48 (role 안내) | 92.8% | 87.9% |
| 추론만 | 48 (role 없음) | 80.5% | 81.3% |

모델이 붙인 role 연결의 약 13%가 틀렸습니다.

**주의: 예비 수치입니다.** 정답은 AI 라벨러가 표시했고 사람의 검증을 거치지 않았습니다. 규칙 선정과 채점에 같은 데이터를 썼습니다. 실제 모델의 대기 시간은 아직 측정하지 않았습니다.

도구는 `eval/`에 있습니다. `npm run eval:generate`는 화면 쌍을 수집하고(유료 LLM API 호출), `eval/label.html`은 정답 표시 페이지, `npm run eval`은 채점, `npm run eval:tune`은 규칙 후보 비교입니다. 두 명령은 사람이 표시한 정답(`eval/data/labels.json`)을 찾는데 이 파일은 아직 없습니다. 위 표를 재현하려면 저장소에 있는 AI 정답 파일을 넘깁니다.

```bash
node eval/run.js --labels eval/data/labels.ai.json                              # 1, 2행
node eval/run.js --variant noroles --labels eval/data/labels.ai.noroles.json    # 3행
```

 방법과 전체 결과는 [docs/tech-report.md](docs/tech-report.md)에 있습니다.

## 예제

`npm run dev` 뒤 http://localhost:5173 에서 목록을 볼 수 있습니다. 응답을 미리 적어 두었기 때문에 오프라인에서도 실행됩니다. 샘플 주소 끝에 `?lang=ko`를 붙이면 한국어 화면, `?slow=1`을 붙이면 느린 모핑을 볼 수 있습니다. 샘플별 안내는 [examples/README.md](examples/README.md)(영어)에 있습니다.

| 샘플 | 보여 주는 것 |
|---|---|
| [`examples/home`](examples/home) | **여기부터 보세요.** 전체 화면 업무 홈입니다. 문장을 입력하거나 제안된 문장을 고르면, 답이 도착하는 동안 그 문장에 맞는 화면이 블록 단위로 그려집니다. 이전 화면의 메뉴는 자신을 대신할 블록이 도착할 때까지 남습니다. 왼쪽의 상태(누가 접속했는지, 하다 만 일, 시점)에 따라 홈, 화면, 제안 문장이 달라집니다. 모델 대신 규칙으로 흉내 낸 것입니다. |
| [`examples/replay`](examples/replay) | 실제 모델이 쓴 대화 6개(평가 때 녹화한 것)를 화면 단위로 재생합니다. 답이 스트리밍으로 올 때처럼 골격 화면이 먼저 나오고 블록이 하나씩 그려지며, 이전 화면의 요소가 이어집니다. role을 알려 준 기록과 알려 주지 않은 기록을 비교할 수 있습니다. 블록이 도착하는 속도는 측정값이 아니라 가정한 값입니다. |
| [`examples/project`](examples/project) | 전체 화면 프로젝트 관리. 업무 24건이 보드, 일정표, 표, 담당자별 보기 사이를 한꺼번에 이동합니다. 필터를 걸면 남은 업무가 새 자리로 움직이고, 누른 업무는 그 업무 페이지의 머리말이 됩니다. 모핑을 끄고 비교하는 스위치가 있습니다. |
| [`examples/analytics`](examples/analytics) | 전체 화면 분석 대시보드. "매출이 왜 떨어졌어?"라고 물으면 개요가 조사 화면으로 바뀝니다. 물어본 지표는 머리말로, 나머지 지표는 칩으로, 세 패널의 행은 원인 카드로 이어집니다. |
| [`examples/workspace`](examples/workspace) | 접속자마다 다시 구성되는 업무 홈. 역할, 하다 만 일, 시점, 방금 한 말이 같은 메뉴의 순서와 크기를 정합니다. 할 일을 말하면(회의 준비, 휴가 신청, 결재 처리) 그 메뉴들로 업무 화면을 만들고, 처리 결과가 홈에 반영됩니다. `npm run dev:llm` 뒤 `?agent=llm`으로 열면 실제 모델이 화면을 구성합니다. |
| [`examples/review-panel`](examples/review-panel) | 기존 관리 화면 안의 도우미 패널. 패널만 모핑됩니다. 누른 지적 사항이 상세 화면의 제목이 됩니다. AI는 URL을 쓰지 않고 허용 목록에서 링크 이름만 고릅니다. |
| [`examples/shop`](examples/shop) | 쇼핑 도우미. 한 상품이 카드, 상세 제목, 장바구니 줄로 모핑됩니다. 필터 뒤에 남은 카드는 새 위치로 이동합니다. |
| [`examples/dashboard`](examples/dashboard) | 지표 도우미. 기간을 바꿔 값이 달라져도 지표 타일은 같은 요소로 유지되고, 차트로 열립니다. |
| [`examples/quickstart`](examples/quickstart) | 복사해서 쓰는 HTML 파일 하나. 주문 셋 중 하나가 상세로 열렸다 돌아옵니다. 빌드도 모델도 필요 없습니다. |
| [`examples/vanilla`](examples/vanilla) | 기본 카탈로그를 쓴 고객 지원 데모. 낙관적 전환, 프리페치, 매칭 점수를 모두 보여 주는 패널이 있습니다. |
| [`examples/react`](examples/react) | 같은 매칭을 React 컴포넌트로 씁니다(고객 지원 데모와 같은 내용). |
| [`examples/next`](examples/next) | Next.js 앱(App Router). 서버가 화면을 쓰고 첫 화면은 서버에서 렌더링되며, `<MorphStage>`는 클라이언트 컴포넌트에서 모핑합니다. 경로 이동에는 React의 `<ViewTransition>`을 함께 씁니다. 패키지를 npm에서 설치하며, 해당 폴더에서 `npm install && npm run dev`로 실행합니다. |
| [`examples/llm`](examples/llm) | 실제 LLM에 화면 기술을 요청하는 작은 서버(`npm run dev:llm`, 환경 변수에 API 키 필요). |

대부분의 샘플은 파일 세 개로 이루어집니다. `catalog.js`(AI가 쓸 수 있는 컴포넌트), `agent.js`(AI의 응답), `main.js`([`examples/shared`](examples/shared)의 `boot()` 호출 한 번)입니다. 전체 화면 샘플(`home`, `project`, `analytics`, `replay`)은 자체 페이지와 스타일을 가집니다. 샘플을 추가하는 방법은 [CONTRIBUTING.md](CONTRIBUTING.md)(영어)에 있습니다.

## 저장소 구성

| 경로 | 내용 |
|---|---|
| `packages/core/src/match.js` | 순수 로직: 매칭, 텍스트 유사도, 화면 기술 펼치기 |
| `packages/core/src/skeleton.js` | 순수 로직: 낙관적 전환용 스켈레톤 화면 |
| `packages/core/src/catalog.js` | 기본 컴포넌트 카탈로그(순수 DOM), `defaultTypePairs`, `defaultSkeleton`, `defaultLabels` |
| `packages/core/src/runtime.js` | 브라우저 런타임: 카탈로그로 그리고 View Transitions API로 모핑 |
| `packages/core/src/transitions.css` | 전환 의도별 애니메이션 |
| `packages/core/src/prompt.js` | 순수 로직: 모델에 줄 시스템 프롬프트, 응답 JSON 스키마, 사용자 메시지 |
| `packages/core/src/index.js`, `index.d.ts` | 공개 export와 TypeScript 타입 |
| `packages/react/src/index.js` | React 어댑터: `<MorphStage>`, `planTransition` |
| `examples/` | 실행할 수 있는 예제 |
| `eval/` | 평가 도구와 데이터 |
| `docs/` | AI 에이전트용 안내(영어), 기술 리포트, 이미지 |
| `llms.txt`, `AGENTS.md` | 이 저장소를 읽거나 쓰는 AI 도구의 시작점 |

## 한계

- **평가는 예비 단계입니다.** 위 주의 사항을 참고하세요. 모델 1종, 시나리오 6개, 화면 96쌍이 대상입니다. 다른 모델, 다른 카탈로그, 더 큰 화면에서의 결과는 모릅니다.
- **기본 텍스트 유사도는 글자 기반입니다.** 뜻은 같고 표현이 다른 텍스트는 놓칩니다. `similarity` 옵션으로 직접 만든 함수를 대신 넣을 수 있지만, 뜻을 비교하는 함수는 기본으로 들어 있지 않습니다.
- **실제 모델의 대기 시간을 측정하지 않았고**, 전환이 어떻게 느껴지는지에 대한 사용자 연구도 없습니다.
- **브라우저 테스트가 모든 것을 다루지는 않습니다.** `npm run test:browser`가 런타임과 샘플 7개를 Chromium, Firefox, WebKit에서 실행합니다(쌍 모핑, 겹치는 호출, 렌더링 오류, 움직임 줄이기, View Transitions API 미지원). 화면이 바뀐 뒤 키보드 포커스가 어디에 놓이는지는 테스트하지만, 그때 스크린 리더가 무엇을 읽는지는 테스트하지 않았고, 모핑이 어떻게 보이는지는 눈으로만 확인했습니다.
- **업무 홈의 실제 모델 연결(`?agent=llm`)은 실제 호출로 확인하지 않았습니다.** 모델 응답을 검사하는 로직과 호출 실패 시 대체 동작만 테스트했습니다.
- **React 어댑터:** 뷰 전환을 직접 시작합니다. Next.js 예제에서 React의 `<ViewTransition>`과 나란히 동작하는 것을 확인했습니다(경로 이동은 React가, 화면 변경은 semantic-morph가 애니메이션). 다만 경로와 화면이 한 번의 업데이트로 동시에 바뀌는 경우는 시도하지 않았고, 예제는 Chromium에서만 확인했습니다.
- **TypeScript 타입**은 소스에서 생성하지 않고 손으로 작성했습니다. `npm run typecheck`가 문서의 사용 예로 컴파일해 확인하고, 소스에는 있는데 타입에 없는(또는 그 반대인) export, 옵션, prop이 있으면 테스트가 실패합니다. 인자와 반환값의 타입은 여전히 어긋날 수 있습니다.
- View Transitions API를 지원하지 않거나 움직임 줄이기 설정이 켜져 있으면 애니메이션 없이 화면이 바뀝니다.

## 기여

기여를 환영합니다. 작은 기여일수록 받아들이기 쉽습니다. 잘못 연결된 화면 쌍 제보, 카탈로그 컴포넌트, 새 분야의 샘플, 브라우저 테스트 같은 것입니다. '한계'의 항목 대부분이 열려 있는 일이고, 유료 API 없이 할 수 있는 다음 항목부터 시작하기 좋습니다.

- 평가 세트에 사람이 정답 표시하기 (`eval/label.html`이 표시 페이지)
- 다른 모델, 다른 카탈로그로 만든 화면 쌍
- 뜻을 비교하는 텍스트 유사도 함수 (`similarity` 옵션에 넣을 수 있는 것)
- 경로와 스테이지 화면이 동시에 바뀌는 업데이트를 React `<ViewTransition>`과 함께 쓰는 경우
- 화면이 바뀔 때의 스크린 리더 동작

준비 방법, 원칙, 샘플 추가 방법은 [CONTRIBUTING.md](CONTRIBUTING.md)(영어)에 있습니다. 질문과 제안은 [이슈](https://github.com/jaehwant/semantic-morph/issues)로 남겨 주세요.

## 라이선스

Apache-2.0 ([LICENSE](LICENSE) 참고)
