// React 예제: 모의 에이전트 + 낙관적 전환(골격 화면) + 의미 기반 모핑.
import { createElement as h, useCallback, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { MorphStage } from 'semantic-morph-react';
import { skeletonSpec, defaultSkeleton, defaultTypePairs } from 'semantic-morph';
import { catalog } from './catalog.js';
import { respond } from '../vanilla/agent.js';

const SKELETON = { ...defaultSkeleton, tail: [{ type: 'Input', role: 'primaryInput', props: { placeholder: 'AI가 화면을 구성하는 중…' } }] };
const DELAY = 1200; // 모의 AI 지연

function App() {
  const [view, setView] = useState({ spec: null, source: null });
  const [report, setReport] = useState('React 예제 · 카드를 눌러 보세요');
  const stage = useRef(null);
  const current = useRef(null);
  const busy = useRef(false);

  const say = useCallback(async (text, source) => {
    if (busy.current) return;
    busy.current = true;
    try {
      // 1) AI 응답 전에 골격 화면으로 먼저 전환  2) 응답이 오면 실제 화면으로 전환
      setView({ spec: skeletonSpec(text, stage.current?.blockOf(source), SKELETON), source });
      const spec = await respond(text, current.current, { delay: DELAY });
      current.current = spec;
      setView({ spec, source: null });
    } finally {
      busy.current = false;
    }
  }, []);

  useEffect(() => {
    respond('홈', null).then((spec) => { current.current = spec; setView({ spec, source: null }); });
  }, []);

  return h('div', { className: 'app' },
    h(MorphStage, {
      ref: stage, id: 'stage', 'aria-live': 'polite',
      spec: view.spec, source: view.source, catalog, typePairs: defaultTypePairs, onSay: say,
      onRender: (spec, r) => setReport(`${spec.id} · 연속성 ${Math.round(r.continuity * 100)}% · 연결 ${r.pairs.length}개 (추론 ${r.pairs.filter((p) => p.how === 'inferred').length})`),
    }),
    h('output', { id: 'timing', className: 'timing' }, report));
}

createRoot(document.getElementById('root')).render(h(App));
