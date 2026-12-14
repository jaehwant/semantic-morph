// React example: mock agent + optimistic transition (skeleton screen) + semantic morphing.
import { createElement as h, useCallback, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { MorphStage } from 'semantic-morph-react';
import { skeletonSpec, defaultSkeleton, defaultTypePairs } from 'semantic-morph';
import { catalog } from './catalog.js';
import { respond } from '../vanilla/agent.js';

const SKELETON = { ...defaultSkeleton, tail: [{ type: 'Input', role: 'primaryInput', props: { placeholder: 'AI가 화면을 구성하는 중…' } }] };
const DELAY = 1200; // mock AI delay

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
      // 1) Switch to the skeleton screen before the AI answers  2) switch to the real screen when it does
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
