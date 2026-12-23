// The package in a real page: as plain files, in Vite's dev server and in a Vite build.
// `npm run build` has to run first.
import assert from 'node:assert/strict';
import { cp, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { build, createServer, preview } from 'vite';

const root = fileURLToPath(new URL('..', import.meta.url));
const page_script = `
	import { Blood } from 'blood-web';
	const heard = [];
	const blood = new Blood({ onprogress: (part) => heard.push(part) });
	const files = (n) => ({
		'app.blood': 'namespace app\\n\\npub fn two() -> i64 { 2 }\\n',
		'app_tests.blood': 'namespace app\\n\\ntest "is two" { assert two() == ' + n + ' }\\n'
	});
	window.run = async () => {
		await blood.load();
		const [good, bad] = await Promise.all([blood.check(files(2)), blood.check(files(3))]);
		const refused = await blood.check({ 'app.blood': 'namespace app\\n\\npub fn two() -> i64 { "2" }\\n' });
		const cut = blood.check(files(2)).then(() => 'answered', (error) => error.message);
		blood.close();
		const again = await blood.check(files(2));
		return { heard, good: good.tests[0]?.passed, bad: bad.tests[0]?.passed, refused, cut: await cut, again: again.tests[0]?.passed };
	};
`;

let browser;
let app;
const closing = [];

before(async () => {
	app = await mkdtemp(join(tmpdir(), 'blood-web-'));
	// A copy, as npm would install it, and not a link into this repository.
	const installed = join(app, 'node_modules/blood-web');
	await mkdir(installed, { recursive: true });
	for (const part of ['src', 'dist', 'package.json']) await cp(join(root, part), join(installed, part), { recursive: true });
	await symlink(join(root, 'node_modules/vite'), join(app, 'node_modules/vite'));
	await writeFile(join(app, 'package.json'), '{ "type": "module" }');
	await writeFile(join(app, 'main.js'), page_script);
	await writeFile(join(app, 'index.html'), '<!doctype html><title>test</title><script type="module" src="./main.js"></script>');
	await writeFile(join(app, 'plain.html'), '<!doctype html><title>test</title><script type="importmap">{ "imports": { "blood-web": "./node_modules/blood-web/src/index.js" } }</script><script type="module" src="./main.js"></script>');
	browser = await chromium.launch();
});

after(async () => {
	await browser?.close();
	for (const close of closing) await close();
	await rm(app, { recursive: true, force: true });
});

async function visit(url) {
	const context = await browser.newContext();
	const errors = [];
	const page = await context.newPage();
	page.on('pageerror', (error) => errors.push(error.message));
	await page.goto(url);
	await page.waitForFunction(() => window.run);
	const result = await page.evaluate(() => window.run());
	assert.deepEqual(errors, []);
	assert.equal(result.good, true);
	assert.equal(result.bad, false);
	assert.equal(result.refused.ok, false);
	assert.match(result.refused.diagnostics[0], /app\.blood:3/);
	assert.equal(result.cut, 'The compiler was closed.');
	assert.equal(result.again, true);
	assert.ok(result.heard.length > 1 && result.heard.every((part) => part >= 0 && part <= 1));
	assert.ok(result.heard.includes(1), 'progress reaches 1');
	await context.close();
}

test('as plain files', async () => {
	const types = { '.html': 'text/html', '.js': 'text/javascript' };
	const asked = [];
	const server = createHttpServer(async (request, response) => {
		const path = new URL(request.url, 'http://localhost').pathname;
		asked.push(path);
		try {
			const body = await readFile(join(app, path));
			response.writeHead(200, { 'content-type': types[extname(path)] ?? 'application/octet-stream' }).end(body);
		} catch {
			response.writeHead(404).end();
		}
	});
	await new Promise((done) => server.listen(0, '127.0.0.1', done));
	closing.push(() => server.close());
	await visit(`http://127.0.0.1:${server.address().port}/plain.html`);
	const packed = asked.filter((path) => path.endsWith('.zst'));
	assert.equal(packed.length, new Set(packed).size, 'the second worker takes the compiler from this device');
});

test("in Vite's dev server", async () => {
	const server = await createServer({ root: app, logLevel: 'error', server: { host: '127.0.0.1', port: 0 } });
	closing.push(() => server.close());
	await server.listen();
	await visit(`http://127.0.0.1:${server.httpServer.address().port}/`);
});

test('in a Vite build, below a folder', async () => {
	await build({ root: app, logLevel: 'error', base: '/some/where/' });
	const server = await preview({ root: app, logLevel: 'error', base: '/some/where/', preview: { host: '127.0.0.1', port: 0 } });
	closing.push(() => server.close());
	await visit(`http://127.0.0.1:${server.httpServer.address().port}/some/where/`);
});
