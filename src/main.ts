import './style.css';

// M0 slice 1 placeholder: the boot/title flow is built in later slices.
const ui = document.getElementById('ui');
if (ui) {
  ui.innerHTML = `<div class="screen" data-screen="title"><h1>Tempo Guard</h1><p>Scaffold online.</p></div>`;
}
