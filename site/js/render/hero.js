import { iconKey, isNight, iconUrl, captionMargin } from '../logic/icons.js';
import { dateLabel } from '../logic/format.js';
import { h, img, deg } from './sections.js';
import { menu, refresh } from './ui-icons.js';

// 精簡列右側的淺藍區塊加天氣圖示；沒有天氣現象就不放圖示。
function panel(data) {
  const parts = [h('div', 'hero-panel')];
  const weather = data.threeDay?.current.weather;
  if (weather) parts.push(img(iconUrl(iconKey(weather), { night: isNight(data.generatedAt) }), '', 'hero-icon'));
  return parts;
}

// 溫度卡片：左欄地點、日期、實測溫度、未來 24 小時最高最低溫；右欄天氣圖示，正下方是天氣現象。
// 右上角是選單圖示，點了打開地點選單（地點文字本身不是按鈕）。
// 地點文字後面是重新整理：加到主畫面開啟時沒有瀏覽器的重新整理，整頁重新載入，資料和網站本身都會更新。
export function renderHero(el, data, { onOpenPicker }) {
  const next = data.threeDay?.next24h;
  const weather = data.threeDay?.current.weather;

  const menuBtn = h('button', 'menu-btn');
  menuBtn.type = 'button';
  menuBtn.id = 'menu';
  menuBtn.setAttribute('aria-label', '選擇地點');
  menuBtn.innerHTML = menu;
  menuBtn.addEventListener('click', onOpenPicker);

  const refreshBtn = h('button', 'refresh-btn');
  refreshBtn.type = 'button';
  refreshBtn.setAttribute('aria-label', '重新整理');
  refreshBtn.innerHTML = refresh;
  refreshBtn.addEventListener('click', () => location.reload());

  const t = data.observation?.temperature?.value;
  const temp = h('div', 'temp', typeof t === 'number' ? String(Math.round(t)) : '--');
  temp.append(h('span', 'unit', '°C'));

  const place = h('div', 'place', `${data.county} ${data.town}`);
  place.append(refreshBtn);

  const text = h('div', 'hero-text');
  text.append(
    place,
    h('div', 'hero-date', dateLabel(data.generatedAt)),
    temp,
  );
  // 未來 24 小時和天氣現象是卡片格線的同一列，兩行字對齊同一條基線；圖示在天氣現象正上方
  const card = h('div', 'hero-card');
  card.append(text, h('div', 'hero-range', `未來 24 小時 ${deg(next?.min)}–${deg(next?.max)}`));
  if (weather) {
    const key = iconKey(weather), night = isNight(data.generatedAt);
    const look = h('div', 'hero-look');
    look.append(img(iconUrl(key, { night }), '', 'hero-look-icon'));
    // 天氣現象往上疊到圖示畫到的最低點下方；每個圖示畫到的高度不同，雨滴、雪花不會被字蓋到
    look.style.marginBottom = `${captionMargin(key, { night })}%`;
    card.append(look);
  }
  card.append(h('div', 'hero-weather', weather || '--'));
  el.replaceChildren(card, menuBtn);
}

let observer = null;

// 最上方離開畫面時，頂端固定顯示精簡版（名稱、溫度、天氣）。
export function setupCompactHeader(heroEl, compactEl, data) {
  observer?.disconnect();
  const row = h('div', 'compact-row');
  row.append(
    h('span', 'compact-temp', deg(data.observation?.temperature?.value)),
    h('span', 'compact-weather', data.threeDay?.current.weather || '--'),
  );
  const text = h('div', 'compact-text');
  text.append(h('div', 'compact-place', `${data.county} ${data.town}`), row);
  compactEl.replaceChildren(...panel(data), text);
  compactEl.classList.remove('show');
  observer = new IntersectionObserver(([entry]) => {
    compactEl.classList.toggle('show', !entry.isIntersecting);
  });
  observer.observe(heroEl);
}
