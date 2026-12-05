function escapeSvg(text) {
  return String(text ?? "").replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[ch]);
}

export function renderPlanSvg({
  title = "Plan diagram",
  points = [],
  lines = [],
  polygons = [],
  circles = [],
  ellipses = [],
  northArrow = true,
}) {
  const allCoords = [];
  points.forEach((p) => allCoords.push([p.easting, p.northing]));
  polygons.forEach((poly) => poly.points.forEach((p) => allCoords.push([p.easting, p.northing])));
  lines.forEach((l) => {
    allCoords.push([l.from.easting, l.from.northing], [l.to.easting, l.to.northing]);
  });
  circles.forEach((c) => {
    allCoords.push(
      [c.easting - c.radius, c.northing - c.radius],
      [c.easting + c.radius, c.northing + c.radius],
    );
  });

  const valid = allCoords.filter(([e, n]) => Number.isFinite(e) && Number.isFinite(n));
  if (!valid.length) return "";

  const minE = Math.min(...valid.map(([e]) => e));
  const maxE = Math.max(...valid.map(([e]) => e));
  const minN = Math.min(...valid.map(([, n]) => n));
  const maxN = Math.max(...valid.map(([, n]) => n));

  const spanE = Math.max(maxE - minE, 1e-6);
  const spanN = Math.max(maxN - minN, 1e-6);
  const width = 560;
  const height = 280;
  const pad = 42;
  const scale = Math.min((width - 2 * pad) / spanE, (height - 2 * pad) / spanN);
  const offsetX = (width - spanE * scale) / 2;
  const offsetY = (height - spanN * scale) / 2;

  const mapX = (e) => offsetX + (e - minE) * scale;
  const mapY = (n) => height - (offsetY + (n - minN) * scale);

  const polygonMarkup = polygons.map((poly) => {
    const pts = poly.points.map((p) => `${mapX(p.easting).toFixed(1)},${mapY(p.northing).toFixed(1)}`).join(" ");
    const fill = poly.fill || "color-mix(in srgb, var(--accent) 14%, transparent)";
    const stroke = poly.stroke || "var(--accent)";
    return `<polygon points="${pts}" fill="${fill}" stroke="${stroke}" stroke-width="2" />`;
  }).join("");

  const circleMarkup = circles.map((c) => (
    `<circle cx="${mapX(c.easting).toFixed(1)}" cy="${mapY(c.northing).toFixed(1)}" r="${(c.radius * scale).toFixed(1)}" fill="none" stroke="${c.stroke || "var(--muted)"}" stroke-width="1.5" stroke-dasharray="4 3" />`
  )).join("");

  const lineMarkup = lines.map((l) => {
    const x1 = mapX(l.from.easting).toFixed(1);
    const y1 = mapY(l.from.northing).toFixed(1);
    const x2 = mapX(l.to.easting).toFixed(1);
    const y2 = mapY(l.to.northing).toFixed(1);
    const dash = l.dashed ? 'stroke-dasharray="5 4"' : "";
    const stroke = l.color || "var(--accent)";
    const mx = ((Number(x1) + Number(x2)) / 2).toFixed(1);
    const my = ((Number(y1) + Number(y2)) / 2 - 5).toFixed(1);
    const label = l.label ? `<text x="${mx}" y="${my}" fill="var(--muted)" font-size="10" text-anchor="middle">${escapeSvg(l.label)}</text>` : "";
    return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="${l.width || 2}" ${dash} />${label}`;
  }).join("");

  const ellipseMarkup = ellipses.map((el) => {
    const cx = mapX(el.easting).toFixed(1);
    const cy = mapY(el.northing).toFixed(1);
    const rx = Math.max(2, (el.rx || el.a || 0) * scale * (el.exaggeration || 1)).toFixed(1);
    const ry = Math.max(2, (el.ry || el.b || 0) * scale * (el.exaggeration || 1)).toFixed(1);
    const deg = Number(el.rotationDeg || 0).toFixed(2);
    return `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" transform="rotate(${deg} ${cx} ${cy})" fill="color-mix(in srgb, var(--error) 15%, transparent)" stroke="var(--error)" stroke-width="1.5" />`;
  }).join("");

  const pointMarkup = points.map((p) => {
    const cx = mapX(p.easting).toFixed(1);
    const cy = mapY(p.northing).toFixed(1);
    const color = p.color || "var(--ink)";
    const r = p.fixed ? 4.5 : 3.5;
    const shape = p.fixed
      ? `<polygon points="${cx},${Number(cy) - 5} ${Number(cx) - 4.5},${Number(cy) + 4} ${Number(cx) + 4.5},${Number(cy) + 4}" fill="${color}" />`
      : `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${color}" stroke="var(--panel)" stroke-width="1.2" />`;
    const label = p.label
      ? `<text x="${Number(cx) + 7}" y="${Number(cy) - 5}" fill="var(--ink)" font-size="11" font-weight="700">${escapeSvg(p.label)}</text>`
      : "";
    return `${shape}${label}`;
  }).join("");

  const northMarkup = northArrow
    ? `<g transform="translate(${width - 28}, 24)" aria-hidden="true">
        <line x1="0" y1="18" x2="0" y2="-10" stroke="var(--ink)" stroke-width="1.5" />
        <polygon points="0,-14 -4,-6 4,-6" fill="var(--ink)" />
        <text x="0" y="-17" fill="var(--ink)" font-size="10" font-weight="700" text-anchor="middle">N</text>
      </g>`
    : "";

  return `<figure class="diagram-box">
    <svg viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeSvg(title)}">
      <title>${escapeSvg(title)}</title>
      ${circleMarkup}
      ${polygonMarkup}
      ${lineMarkup}
      ${ellipseMarkup}
      ${pointMarkup}
      ${northMarkup}
    </svg>
    <figcaption>${escapeSvg(title)}</figcaption>
  </figure>`;
}

export function renderProfileSvg({ title = "Profile diagram", series = [] }) {
  const allPts = series.flatMap((s) => s.points || []);
  if (allPts.length < 2) return "";
  const minX = Math.min(...allPts.map((p) => p.x));
  const maxX = Math.max(...allPts.map((p) => p.x));
  const minY = Math.min(...allPts.map((p) => p.y));
  const maxY = Math.max(...allPts.map((p) => p.y));
  const spanX = Math.max(maxX - minX, 1e-6);
  const spanY = Math.max(maxY - minY, 1e-3);
  const width = 560;
  const height = 220;
  const padX = 48;
  const padY = 28;
  const mapX = (x) => padX + ((x - minX) / spanX) * (width - 2 * padX);
  const mapY = (y) => height - padY - ((y - minY) / spanY) * (height - 2 * padY);

  const linesMarkup = series.map((s) => {
    const pts = (s.points || []).map((p) => `${mapX(p.x).toFixed(1)},${mapY(p.y).toFixed(1)}`).join(" ");
    const dash = s.dashed ? 'stroke-dasharray="5 4"' : "";
    return `<polyline fill="none" stroke="${s.color || "var(--accent)"}" stroke-width="2" ${dash} points="${pts}" />`;
  }).join("");

  const dotsMarkup = (series[0]?.points || []).map((p) => {
    const cx = mapX(p.x).toFixed(1);
    const cy = mapY(p.y).toFixed(1);
    return `<circle cx="${cx}" cy="${cy}" r="3" fill="var(--ink)" />` +
      (p.label ? `<text x="${cx}" y="${Number(cy) - 7}" fill="var(--muted)" font-size="9" text-anchor="middle">${escapeSvg(p.label)}</text>` : "");
  }).join("");

  return `<figure class="diagram-box">
    <svg viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeSvg(title)}">
      <title>${escapeSvg(title)}</title>
      <line x1="${padX}" y1="${height - padY}" x2="${width - padX}" y2="${height - padY}" stroke="var(--line)" stroke-width="1" />
      <line x1="${padX}" y1="${padY}" x2="${padX}" y2="${height - padY}" stroke="var(--line)" stroke-width="1" />
      ${linesMarkup}
      ${dotsMarkup}
    </svg>
    <figcaption>${escapeSvg(title)}</figcaption>
  </figure>`;
}
