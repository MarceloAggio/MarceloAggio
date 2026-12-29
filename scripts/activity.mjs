// Gera o card "Atividade" a partir de calendar.json, em versão larga e estreita, clara e escura.
import fs from 'node:fs';

const { user } = JSON.parse(fs.readFileSync('calendar.json', 'utf8')).data;
const calendar = user.contributionsCollection.contributionCalendar;
const days = calendar.weeks.flatMap((week) => week.contributionDays);

const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const byMonth = new Map();
for (const day of days) {
	const key = day.date.slice(0, 7);
	byMonth.set(key, (byMonth.get(key) ?? 0) + day.contributionCount);
}
const months = [...byMonth].slice(-12).map(([key, value]) => ({ label: MONTHS[Number(key.slice(5)) - 1], value }));

const byLanguage = new Map();
for (const { primaryLanguage } of user.repositories.nodes) {
	if (primaryLanguage) byLanguage.set(primaryLanguage.name, (byLanguage.get(primaryLanguage.name) ?? 0) + 1);
}
const languages = [...byLanguage].map(([label, value]) => ({ label, value }))
	.sort((a, b) => b.value - a.value || a.label.localeCompare(b.label)).slice(0, 5);

const stats = [
	[calendar.totalContributions, 'contribuições'],
	[days.filter((day) => day.contributionCount > 0).length, 'dias ativos'],
	[user.repositories.totalCount, 'repositórios públicos']
];

const THEMES = {
	light: { surface: '#ffffff', border: '#d1d9e0', text: '#1f2328', muted: '#59636e', bar: '#2C7DA0', track: '#eaeef2' },
	dark: { surface: '#0d1117', border: '#3d444d', text: '#f0f6fc', muted: '#9198a1', bar: '#3E94BA', track: '#1c232c' }
};

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const text = (x, y, content, { size = 12, fill, weight = 400, anchor = 'start' }) =>
	`<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}">${escape(content)}</text>`;

function monthChart(x, y, width, height, c) {
	const max = Math.max(1, ...months.map((m) => m.value));
	const peak = months.findIndex((m) => m.value === max);
	const step = width / months.length;
	const barWidth = Math.min(24, step - 8);
	const base = y + height;
	const bars = months.map((m, i) => {
		const cx = x + step * i + step / 2;
		const h = m.value ? Math.max(2, (m.value / max) * height) : 0;
		const r = Math.min(4, h);
		const left = cx - barWidth / 2;
		const bar = h ? `<path d="M${left} ${base}v${-(h - r)}q0 ${-r} ${r} ${-r}h${barWidth - 2 * r}q${r} 0 ${r} ${r}v${h - r}z" fill="${c.bar}"/>` : '';
		const isLabeled = i === peak || i === months.length - 1;
		return bar + text(cx, base + 18, m.label, { size: 11, fill: c.muted, anchor: 'middle' })
			+ (isLabeled ? text(cx, base - h - 6, m.value, { fill: c.text, weight: 600, anchor: 'middle' }) : '');
	});
	return `<line x1="${x}" y1="${base + 0.5}" x2="${x + width}" y2="${base + 0.5}" stroke="${c.border}"/>${bars.join('')}`;
}

function languageChart(x, y, width, c) {
	const max = Math.max(1, ...languages.map((l) => l.value));
	const start = x + 82;
	const full = width - 82 - 24;
	return languages.map((l, i) => {
		const cy = y + i * 27;
		return text(x, cy + 4, l.label, { fill: c.text })
			+ `<rect x="${start}" y="${cy - 4}" width="${full}" height="8" rx="4" fill="${c.track}"/>`
			+ `<rect x="${start}" y="${cy - 4}" width="${(l.value / max) * full}" height="8" rx="4" fill="${c.bar}"/>`
			+ text(x + width, cy + 4, l.value, { fill: c.text, weight: 600, anchor: 'end' });
	}).join('');
}

const statRow = (x, y, step, c) => stats.map(([value, label], i) =>
	text(x + step * i, y, value, { size: 26, weight: 600, fill: c.text }) + text(x + step * i, y + 19, label, { fill: c.muted })).join('');
const heading = (x, y, content, c) => text(x, y, content, { size: 13, weight: 600, fill: c.text });

function card(layout, c) {
	const wide = layout === 'wide';
	const [width, height] = wide ? [846, 292] : [400, 480];
	const body = wide
		? statRow(24, 48, 170, c)
			+ `<line x1="24" y1="88.5" x2="822" y2="88.5" stroke="${c.border}"/>`
			+ heading(24, 116, 'Contribuições por mês', c) + monthChart(24, 146, 500, 104, c)
			+ heading(572, 116, 'Repositórios por linguagem', c) + languageChart(572, 146, 250, c)
		: statRow(20, 44, 122, c)
			+ `<line x1="20" y1="82.5" x2="380" y2="82.5" stroke="${c.border}"/>`
			+ heading(20, 110, 'Contribuições por mês', c) + monthChart(20, 140, 360, 100, c)
			+ `<line x1="20" y1="284.5" x2="380" y2="284.5" stroke="${c.border}"/>`
			+ heading(20, 312, 'Repositórios por linguagem', c) + languageChart(20, 342, 360, c);
	const summary = stats.map(([value, label]) => `${value} ${label}`).join(', ');
	return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" font-family="-apple-system,BlinkMacSystemFont,'Segoe UI','Noto Sans',Helvetica,Arial,sans-serif">`
		+ `<title>Atividade no GitHub no último ano: ${escape(summary)}</title>`
		+ `<rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="6" fill="${c.surface}" stroke="${c.border}"/>${body}</svg>`;
}

fs.mkdirSync('dist', { recursive: true });
for (const layout of ['wide', 'narrow']) {
	for (const [theme, colors] of Object.entries(THEMES)) fs.writeFileSync(`dist/activity-${layout}-${theme}.svg`, card(layout, colors));
}
