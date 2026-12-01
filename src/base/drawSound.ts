/*
 * The visualisers that came in 0.50, drawn as Base's players draw them: Wave, Mirror, Dots and Ring, from the bands,
 * the bass first and each from 0 to 1.
 */
export function drawSound(g: CanvasRenderingContext2D, style: string, bands: readonly number[], width: number, height: number, ratio: number, colour: string, quiet: string) {
  g.save();
  g.lineCap = 'round';
  if (style === 'WAVE') {
    const line = 2 * ratio;
    const at = bands.map((band, i) => [(width * i) / (bands.length - 1), height - line - (height - line * 2) * band]);
    g.beginPath();
    g.moveTo(at[0][0], at[0][1]);
    for (let i = 1; i < at.length; i++) {
      const middle = (at[i - 1][0] + at[i][0]) / 2;
      g.bezierCurveTo(middle, at[i - 1][1], middle, at[i][1], at[i][0], at[i][1]);
    }
    g.strokeStyle = colour;
    g.lineWidth = line;
    g.stroke();
    g.lineTo(width, height);
    g.lineTo(0, height);
    g.closePath();
    g.globalAlpha = 0.16;
    g.fillStyle = colour;
    g.fill();
  } else if (style === 'MIRROR') {
    const all = [...bands].reverse().concat(bands);
    const gap = 2 * ratio;
    const wide = Math.max(1, (width - gap * (all.length - 1)) / all.length);
    g.fillStyle = quiet;
    g.fillRect(0, height / 2 - ratio / 2, width, ratio);
    g.fillStyle = colour;
    all.forEach((band, i) => {
      const tall = Math.max(2 * ratio, height * band);
      g.globalAlpha = 0.55 + 0.45 * band;
      g.beginPath();
      g.roundRect(i * (wide + gap), height / 2 - tall / 2, wide, tall, wide / 2);
      g.fill();
    });
  } else if (style === 'DOTS') {
    const across = width / bands.length;
    const rows = Math.max(3, Math.floor(height / Math.max(2, Math.min(across, 9 * ratio))));
    const step = height / rows;
    const radius = Math.min(across, step) * 0.34;
    bands.forEach((band, i) => {
      const lit = Math.round(band * rows);
      for (let row = 0; row < rows; row++) {
        g.globalAlpha = row < lit ? 0.5 + (0.5 * row) / rows : 1;
        g.fillStyle = row < lit ? colour : quiet;
        g.beginPath();
        g.arc(across * (i + 0.5), height - step * (row + 0.5), radius, 0, Math.PI * 2);
        g.fill();
      }
    });
  } else if (style === 'RING') {
    const round = [...bands, ...[...bands].reverse()];
    const most = Math.min(width, height) / 2;
    const inner = most * 0.52;
    const rays = round.length * 2;
    const thick = Math.min(5 * ratio, Math.max(1, ((2 * Math.PI * inner) / rays) * 0.5));
    g.translate(width / 2, height / 2);
    g.strokeStyle = quiet;
    g.lineWidth = ratio;
    g.beginPath();
    g.arc(0, 0, inner, 0, Math.PI * 2);
    g.stroke();
    g.strokeStyle = colour;
    g.lineWidth = thick;
    for (let ray = 0; ray < rays; ray++) {
      // Two rays to a band, each between its neighbours, so it reads as a ring rather than as ten spikes.
      const here = round[ray >> 1];
      const band = ray % 2 === 0 ? here : (here + round[((ray >> 1) + 1) % round.length]) / 2;
      const turn = (2 * Math.PI * ray) / rays - Math.PI / 2;
      const reach = inner + (most - inner - thick) * band + thick;
      g.globalAlpha = 0.5 + 0.5 * band;
      g.beginPath();
      g.moveTo(Math.cos(turn) * inner, Math.sin(turn) * inner);
      g.lineTo(Math.cos(turn) * reach, Math.sin(turn) * reach);
      g.stroke();
    }
  }
  g.restore();
}
