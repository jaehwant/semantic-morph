'use client';
// The components a screen may use. Each one spreads `morph` onto its root element: it carries the ref and the
// view-transition-name. `text` is the text used to match an element with one on the next screen; a component
// without it (Grid) is a container, and its children are matched instead.

function Hero({ props, morph }) {
  return (
    <header className="hero" {...morph}>
      <h1>{props.title}</h1>
      {props.subtitle && <p>{props.subtitle}</p>}
    </header>
  );
}

function Grid({ children, morph }) {
  return <div className="grid" {...morph}>{children}</div>;
}

function Card({ props, say, morph }) {
  return (
    <button type="button" className="card" {...morph} onClick={(e) => props.say && say?.(props.say, e.currentTarget)}>
      <strong>{props.title}</strong>
      {props.body && <span className="body">{props.body}</span>}
    </button>
  );
}

function List({ props, morph }) {
  return (
    <ul className="list" {...morph}>
      {(props.items || []).map((item, i) => (
        <li key={i}><span>{item.label}</span><span className="meta">{item.meta}</span></li>
      ))}
    </ul>
  );
}

function Chips({ props, say, morph }) {
  return (
    <div className="chips" {...morph}>
      {(props.items || []).map((item) => (
        <button key={item} type="button" className="chip" onClick={(e) => say?.(item, e.currentTarget)}>{item}</button>
      ))}
    </div>
  );
}

export const catalog = {
  Hero: { component: Hero, text: (p) => `${p.title || ''} ${p.subtitle || ''}` },
  Grid: { component: Grid },
  Card: { component: Card, text: (p) => `${p.title || ''} ${p.body || ''}` },
  List: { component: List, text: (p) => (p.items || []).map((i) => i.label).join(' ') },
  Chips: { component: Chips, text: (p) => (p.items || []).join(' ') },
};
// A card may become the heading of the next screen.
export const typePairs = { 'Card>Hero': 0.7 };
