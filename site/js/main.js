import { fetchForecast } from './api.js';
import { resolveLocation, isTownList, locateTown } from './logic/location.js';
import { openPicker } from './render/picker.js';
import { renderHero, setupCompactHeader } from './render/hero.js';
import { renderDataTime, renderNowTiles, renderHourly, renderAdvice, renderWeekly, renderObsTiles, renderSun } from './render/sections.js';
import { open72hPanel } from './render/panel72h.js';
import { open7dPanel } from './render/panel7d.js';

const KEY = 'weather.location';
let towns = [];
let current = null;

function loadSaved() {
  try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; }
}
function save(loc) {
  try { localStorage.setItem(KEY, JSON.stringify(loc)); } catch { /* 存不了就算了 */ }
}

const hero = document.getElementById('hero');
const compact = document.getElementById('compact');
const $ = (id) => document.getElementById(id);
const sections = ['data-time', 'now', 'hourly', 'advice', 'weekly', 'obs', 'sun'].map($);

// 鄉鎮只要大概的位置，不用開高精度（比較快也比較省電）；一分鐘內定位過的位置直接沿用。
function getPosition() {
  return new Promise((resolve, reject) =>
    navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 15000, maximumAge: 60000 }));
}
async function loadCoords() {
  const res = await fetch('data/town-coords.json');
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

function openLocationPicker() {
  const locate = navigator.geolocation ? () => locateTown(getPosition, loadCoords) : null;
  openPicker(towns, current, (loc) => { current = loc; save(loc); load(true); }, locate);
}

function render(data) {
  renderHero(hero, data, { onOpenPicker: openLocationPicker });
  setupCompactHeader(hero, compact, data);
  renderDataTime($('data-time'), data);
  renderNowTiles($('now'), data);
  renderHourly($('hourly'), data, { onDetail: () => open72hPanel(data) });
  renderAdvice($('advice'), data);
  renderWeekly($('weekly'), data, { onDetail: () => open7dPanel(data) });
  renderObsTiles($('obs'), data);
  renderSun($('sun'), data);
}

// 載入中或出錯時，只留最上方那一塊顯示狀態。
function clearSections() {
  for (const s of sections) s.replaceChildren();
  compact.classList.remove('show');
}

function renderError(err) {
  const msg = document.createElement('p');
  msg.className = 'error';
  msg.textContent = `無法取得天氣資料：${err.message}`;
  const retry = document.createElement('button');
  retry.type = 'button';
  retry.textContent = '重試';
  retry.addEventListener('click', () => (towns.length && current ? load() : init()));
  hero.replaceChildren(msg, retry);
  // 存起來的地點一直失敗時，重新整理也還是同一個地點；鄉鎮清單有載入就讓使用者換地點。
  if (towns.length) {
    const other = document.createElement('button');
    other.type = 'button';
    other.textContent = '選擇其他地點';
    other.addEventListener('click', openLocationPicker);
    hero.append(' ', other);
  }
  clearSections();
}

async function load(refocus = false) {
  hero.textContent = '載入中…';
  clearSections();
  try {
    render(await fetchForecast(current.county, current.town));
    if (refocus) document.getElementById('menu')?.focus();
  } catch (err) {
    renderError(err);
  }
}

async function init() {
  try {
    const res = await fetch('data/towns.json');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const list = await res.json();
    if (!isTownList(list)) throw new Error('縣市清單格式不正確');
    towns = list;
  } catch (err) {
    renderError(err);
    return;
  }
  current = resolveLocation(loadSaved(), towns);
  load();
}
init();

// 加到主畫面的 app 切回來時不會自己更新；離開超過一分鐘再回來就整頁重新載入。
// 只離開一下就回來（例如看一則通知）不重新載入，畫面不會每次都閃一下「載入中」。
let hiddenAt = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) hiddenAt = Date.now();
  else if (hiddenAt && Date.now() - hiddenAt >= 60000) location.reload();
});
