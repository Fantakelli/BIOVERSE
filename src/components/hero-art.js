// Фирменная иллюстрация главного баннера: двойная спираль на фоне органических форм.
export function heroArt() {
  const W = 460;
  const H = 300;
  const mid = 150;
  const pts = [];
  for (let x = 0; x <= W; x += 6) pts.push([x, Math.sin(x / 34) * 36]);
  const line = (sign) => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${(mid + sign * y).toFixed(1)}`).join('');
  let rungs = '';
  for (let x = 12; x <= W; x += 17) {
    const y = Math.sin(x / 34) * 36;
    rungs += `<line x1="${x}" y1="${(mid + y).toFixed(1)}" x2="${x}" y2="${(mid - y).toFixed(1)}"/>`;
  }
  return `<svg class="hero__helix" viewBox="0 0 ${W} ${H}" aria-hidden="true" focusable="false">
    <g fill="none" stroke-linecap="round">
      <g stroke="#E9E4D5" stroke-width="1.6" opacity=".55">${rungs}</g>
      <path d="${line(1)}" stroke="#D5A66C" stroke-width="3.2"/>
      <path d="${line(-1)}" stroke="#9DBB93" stroke-width="3.2"/>
    </g>
  </svg>`;
}

/** Знак логотипа: лист внутри скруглённого квадрата. */
export function logoMark(size = 34) {
  return `<svg class="logo__mark" viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true" focusable="false"><rect width="64" height="64" rx="18" fill="#183B2B"/><path d="M17 47c0-17 11-27 30-29 0 19-11 29-30 29z" fill="#71966B"/><path d="M17 47L38 26" stroke="#E9E4D5" stroke-width="3.2" stroke-linecap="round"/><circle cx="47" cy="17" r="4.2" fill="#D5A66C"/></svg>`;
}
