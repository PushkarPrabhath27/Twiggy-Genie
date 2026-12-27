import React, { useEffect, useState } from 'react';

const EXAMPLES = [
  'spicy paneer under ₹250',
  'mujhe dosa chahiye',
  'no peanuts, under ₹300',
];

export function HeroExamples() {
  const [example, setExample] = useState(EXAMPLES[0]);

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const search = document.querySelector('.tg-search-bar');
    const exampleNode = document.querySelector('.hero-example');
    let focused = false;
    let inView = true;
    let index = 0;
    let length = EXAMPLES[0].length;
    let deleting = true;
    let timer;

    function schedule(delay) {
      window.clearTimeout(timer);
      if (!media.matches && !document.hidden && !focused && inView) timer = window.setTimeout(tick, delay);
    }

    function tick() {
      const current = EXAMPLES[index];
      length += deleting ? -1 : 1;
      setExample(current.slice(0, Math.max(0, length)));
      if (length === 0) {
        index = (index + 1) % EXAMPLES.length;
        deleting = false;
      } else if (length >= EXAMPLES[index].length) {
        deleting = true;
      }
      schedule(length === 0 || length >= EXAMPLES[index].length ? 900 : deleting ? 45 : 75);
    }

    const pause = () => { focused = true; window.clearTimeout(timer); };
    const resume = event => { if (search?.contains(event.relatedTarget)) return; focused = false; schedule(600); };
    const onMotionChange = () => {
      window.clearTimeout(timer);
      if (media.matches) setExample(EXAMPLES[0]);
      else schedule(900);
    };
    const onVisibilityChange = () => schedule(600);
    const observer = typeof IntersectionObserver === 'function' && exampleNode
      ? new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; schedule(600); })
      : null;
    observer?.observe(exampleNode);
    search?.addEventListener('focusin', pause);
    search?.addEventListener('focusout', resume);
    media.addEventListener?.('change', onMotionChange);
    document.addEventListener('visibilitychange', onVisibilityChange);
    schedule(1400);
    return () => {
      window.clearTimeout(timer);
      observer?.disconnect();
      search?.removeEventListener('focusin', pause);
      search?.removeEventListener('focusout', resume);
      media.removeEventListener?.('change', onMotionChange);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  return <p className="hero-example" aria-label="Example searches: spicy paneer under 250 rupees; mujhe dosa chahiye; no peanuts, under 300 rupees">
    <span aria-hidden="true">Try saying “<strong>{example}</strong><span className="hero-example-caret">|</span>”</span>
  </p>;
}
