'use client';
// The stage is a client component: the morph happens in the browser. The first screen comes from the server
// as a prop, so it is in the HTML the server sends.
import { useCallback, useRef, useState } from 'react';
import { MorphStage } from 'semantic-morph-react';
import { catalog, typePairs } from './catalog';

export default function Stage({ first }) {
  const [view, setView] = useState({ spec: first, source: null });
  const [status, setStatus] = useState('The first screen was rendered on the server');
  const busy = useRef(false);

  const say = useCallback(async (text, source) => {
    if (busy.current) return;
    busy.current = true;
    try {
      const res = await fetch('/api/screen', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text }) });
      if (!res.ok) throw new Error(`The server answered ${res.status}`);
      // A new spec object makes MorphStage morph from the screen that is showing. `source` is the pressed element.
      setView({ spec: await res.json(), source });
    } catch (error) {
      setStatus(`Could not get the next screen: ${error.message}`);
    } finally {
      busy.current = false;
    }
  }, []);

  return (
    <>
      <MorphStage
        id="stage"
        spec={view.spec}
        source={view.source}
        catalog={catalog}
        typePairs={typePairs}
        onSay={say}
        onRender={(spec, r) => setStatus(`${r.pairs.length} element${r.pairs.length === 1 ? '' : 's'} carried over from the previous screen`)}
      />
      <output id="status" className="status">{status}</output>
    </>
  );
}
