// Scroll drives the field: each step holds a shape, then morphs into the next one.
import { Field } from './field.js';
import { SHAPES } from './shapes.js';

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const clamp = (v, a, b) => Math.min(Math.max(v, a), b);

const SKILLS = [
  ['Oracy & presentation', 'Communication'], ['AI literacy', 'Critical thinking'],
  ['Data literacy', 'Systems thinking'], ['Problem solving & design', 'Creativity'],
  ['Digital fluency & wellbeing', 'Collaboration'], ['Research & inquiry', 'Empathy & ethics'],
  ['Financial literacy', 'Enterprise & initiative'], ['Practical life skills', 'Resilience'],
];

document.fonts.ready.then(boot);

function boot() {
  const mobile = innerWidth < 800;
  const n = mobile ? 26000 : 52000;
  const shapes = SHAPES.map(make => make(n));
  const field = new Field($('[data-stage]'), n);
  const steps = $$('.step');
  let pair = -1;

  const update = () => {
    const mid = innerHeight / 2;
    let index = 0, local = 0;
    steps.forEach((s, i) => {
      const r = s.getBoundingClientRect();
      if (r.top <= mid) { index = i; local = clamp((mid - r.top) / r.height, 0, 1); }
    });
    if (index !== pair) {
      const forward = index > pair;
      field.setPair(shapes[index], shapes[Math.min(index + 1, shapes.length - 1)], forward ? 0 : 1);
      pair = index;
      steps.forEach((s, i) => s.classList.toggle('on', i === index));
      $('[data-step-no]').textContent = String(index + 1).padStart(2, '0');
    }
    field.setMorph(index === steps.length - 1 ? 0 : clamp((local - 0.55) / 0.45, 0, 1));
    field.setOffset(mobile ? 0 : 1.9, mobile ? 2.3 : 0, mobile ? 0.7 : 1);
    document.body.classList.toggle('scrolled', scrollY > 40);
  };
  addEventListener('scroll', update, { passive: true });
  addEventListener('resize', update);
  update();
  cycleSkills();
  initForm();
}

function cycleSkills() {
  const t = $('.ticker');
  let i = 0;
  setInterval(() => {
    t.classList.add('swap');
    setTimeout(() => {
      i = (i + 1) % SKILLS.length;
      $('[data-skill]').textContent = SKILLS[i][0];
      $('[data-cap]').textContent = SKILLS[i][1];
      t.classList.remove('swap');
    }, 400);
  }, 2600);
}

function initForm() {
  const form = $('[data-form]');
  form.querySelectorAll('.grades button').forEach(b => b.addEventListener('click', () => {
    form.querySelectorAll('.grades button').forEach(x => x.classList.toggle('on', x === b));
  }));
  form.addEventListener('submit', e => {
    e.preventDefault();
    $('[data-form-note]').textContent = 'Mockup: nothing was sent';
  });
}
