// Compiled by `npm run typecheck`, never run.
import { useRef, useState } from 'react';
import { MorphStage, planTransition, type BlockComponentProps, type MorphStageHandle, type ReactCatalog } from 'semantic-morph-react';
import { defaultTypePairs, type ScreenSpec } from 'semantic-morph';

function Card({ props, say, morph }: BlockComponentProps<{ title: string; say: string }>) {
  return <button {...morph} onClick={(e) => say?.(props.say, e.currentTarget)}>{props.title}</button>;
}
const catalog: ReactCatalog = { Card: { component: Card, text: (p) => p.title } };

export function App({ first }: { first: ScreenSpec }) {
  const [spec, setSpec] = useState<ScreenSpec | null>(first);
  const [source, setSource] = useState<HTMLElement | null>(null);
  const stage = useRef<MorphStageHandle>(null);
  return (
    <MorphStage
      keepFocus={false}
      ref={stage}
      spec={spec}
      source={source}
      catalog={catalog}
      typePairs={defaultTypePairs}
      intent="drill"
      as="section"
      className="stage"
      onSay={(text, el) => { setSource(el ?? null); void stage.current?.blockOf(el); setSpec({ id: text, blocks: [] }); }}
      onRender={(shown, report) => { void shown.id; void report.continuity; }}
    />
  );
}
let id = 0;
const plan = planTransition([], { id: 'a', blocks: [] }, catalog, { nextId: () => ++id, typePairs: defaultTypePairs });
void [plan.names, plan.prevNames, plan.pairs, plan.continuity, plan.next];
