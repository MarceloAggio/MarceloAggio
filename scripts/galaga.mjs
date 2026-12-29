// Gera os SVGs do Galaga a partir de calendar.json (buscado antes com `gh api`).
// O pacote não recebe token nem acesso à rede: fetch só devolve o arquivo local.
import fs from 'node:fs';

const calendar = fs.readFileSync('calendar.json', 'utf8');

globalThis.fetch = async (url) => {
	if (String(url) !== 'https://api.github.com/graphql') throw new Error(`Chamada bloqueada: ${url}`);
	return new Response(calendar, { status: 200, headers: { 'content-type': 'application/json' } });
};

const { ArcadeRenderer } = await import('pacman-contribution-graph');

const render = (gameTheme) =>
	new Promise((resolve, reject) => {
		let svg = '';
		new ArcadeRenderer({
			game: 'galaga',
			platform: 'github',
			username: process.env.GITHUB_REPOSITORY_OWNER ?? 'MarceloAggio',
			gameTheme,
			githubSettings: { accessToken: 'unused' },
			svgCallback: (value) => { svg = value; },
			gameOverCallback: () => resolve(svg),
			pointsIncreasedCallback: () => {}
		}).start().catch(reject);
	});

fs.mkdirSync('dist', { recursive: true });
for (const [theme, file] of [['github', 'galaga-contribution-graph.svg'], ['github-dark', 'galaga-contribution-graph-dark.svg']]) {
	const svg = await render(theme);
	if (!svg.startsWith('<svg')) throw new Error(`SVG vazio para o tema ${theme}`);
	fs.writeFileSync(`dist/${file}`, svg);
}
