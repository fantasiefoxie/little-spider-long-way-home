import './styles/main.css';
import { Game } from './game/Game.js';

const container = document.getElementById('app');
const game = new Game(container);

// Hide the loading veil once the first stage is built.
const loading = document.getElementById('loading');
if (loading) {
  loading.style.transition = 'opacity .6s';
  loading.style.opacity = '0';
  setTimeout(() => loading.remove(), 700);
}

window.__littleSpider = game;
