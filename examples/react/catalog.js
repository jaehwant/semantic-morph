// Component catalog for React (written without JSX, so no build tool is needed).
// Each component spreads the morph props it receives onto its root element: they carry ref and view-transition-name.
// The representative text used for matching comes from the core default catalog as is.
import { createElement as h, useEffect, useRef, useState } from 'react';
import { defaultCatalog } from 'semantic-morph';
import { t } from '../shared/i18n.js';

function Hero({ props, morph }) {
  return h('header', { className: 'hero', ...morph }, h('h1', null, props.title), props.subtitle && h('p', null, props.subtitle));
}

function Input({ props, say, morph }) {
  const input = useRef(null);
  useEffect(() => { if (props.autofocus) input.current?.focus(); }, [props.autofocus]);
  return h('form', {
    className: 'input', ...morph,
    onSubmit: (e) => {
      e.preventDefault();
      const v = input.current.value.trim();
      if (v) say?.(v, e.currentTarget);
    },
  }, h('input', { ref: input, type: 'text', placeholder: props.placeholder || '', 'aria-label': props.placeholder || t('입력', 'Message') }), h('button', { type: 'submit' }, props.button || t('보내기', 'Send')));
}

function Card({ props, say, morph }) {
  return h('button', { type: 'button', className: 'card', 'data-say': props.say, ...morph, onClick: (e) => props.say && say?.(props.say, e.currentTarget) },
    props.icon && h('span', { className: 'icon', 'aria-hidden': 'true' }, props.icon),
    h('strong', null, props.title),
    props.body && h('span', { className: 'body' }, props.body));
}

function Grid({ children, morph }) {
  return h('div', { className: 'grid', ...morph }, children);
}

function Chips({ props, say, morph }) {
  return h('div', { className: 'chips', ...morph }, (props.items || []).map((it) =>
    h('button', { key: it, type: 'button', className: 'chip', 'data-say': it, onClick: (e) => say?.(it, e.currentTarget) }, it)));
}

function Bubble({ props, morph }) {
  return h('div', { className: 'bubble', ...morph }, props.text);
}

function Answer({ props, morph }) {
  const text = props.text || '';
  const [shown, setShown] = useState('');
  useEffect(() => {
    const start = performance.now();
    let timer;
    const step = () => {
      const i = Math.ceil((performance.now() - start) / 9);
      setShown(text.slice(0, i));
      if (i < text.length) timer = setTimeout(step, 18);
    };
    step();
    return () => clearTimeout(timer);
  }, [text]);
  return h('div', { className: 'answer', 'aria-label': text, ...morph }, shown);
}

function List({ props, morph }) {
  return h('ul', { className: 'list', ...morph }, (props.items || []).map((it, i) =>
    h('li', { key: i }, h('span', null, it.label), h('span', { className: 'meta' }, it.meta))));
}

function Skeleton({ morph }) {
  return h('div', { className: 'skeleton', 'aria-hidden': 'true', ...morph }, h('span'), h('span'), h('span'));
}

const text = (type) => defaultCatalog[type].text;

export const catalog = {
  Hero: { component: Hero, text: text('Hero') },
  Input: { component: Input, text: text('Input'), slot: true },
  Card: { component: Card, text: text('Card') },
  Grid: { component: Grid },
  Chips: { component: Chips, text: text('Chips'), slot: true },
  Bubble: { component: Bubble, text: text('Bubble') },
  Answer: { component: Answer, text: text('Answer') },
  List: { component: List, text: text('List') },
  Skeleton: { component: Skeleton, text: text('Skeleton') },
};
