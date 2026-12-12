import './style.css';
import { FixedLoop, runRafLoop } from './engine/fixedLoop';
import { setupUpdateToast } from './ui/updateToast';

// M0 placeholder: proves the fixed-step loop runs in the browser. Gameplay arrives in M1.
const ui = document.getElementById('ui');
let ticks = 0;
const loop = new FixedLoop(() => {
  ticks++;
});

if (ui) {
  ui.innerHTML = `<div class="screen" data-screen="title"><h1>Tempo Guard</h1><p id="tick" data-testid="tick">tick 0</p></div>`;
}
const tickEl = document.getElementById('tick');
runRafLoop(loop, () => {
  if (tickEl) tickEl.textContent = `tick ${ticks}`;
});

if (import.meta.env.PROD) setupUpdateToast(() => true);
