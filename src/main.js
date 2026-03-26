import { Game } from './game.js';

const canvas = document.getElementById('game');
const timeLabel = document.getElementById('time');
const dashLabel = document.getElementById('dash');
const statusLabel = document.getElementById('status');
const startButton = document.getElementById('startButton');
const restartButton = document.getElementById('restartButton');
const overlay = document.getElementById('overlay');
const overlayStart = document.getElementById('overlayStart');
const gameover = document.getElementById('gameover');
const overlayRestart = document.getElementById('overlayRestart');
const finalTime = document.getElementById('finalTime');
const dashButton = document.getElementById('dashButton');

const game = new Game({
  canvas,
  timeLabel,
  dashLabel,
  statusLabel,
  startButton,
  restartButton,
  overlay,
  overlayStart,
  gameover,
  overlayRestart,
  finalTime,
  dashButton,
});

game.boot();
