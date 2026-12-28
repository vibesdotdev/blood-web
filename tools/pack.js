// Fills dist: the compiler and the library it checks against, compressed, with a list of them for the
// page. zstd makes them a quarter smaller than gzip. Compressed here, so it makes no difference what
// a web host can do.
import { copyFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { constants, zstdCompress } from 'node:zlib';
import { promisify } from 'node:util';

const [compiler, toolchain, made] = process.argv.slice(2);
const store = `${toolchain}/std-store`;
const unpacker = fileURLToPath(new URL('../node_modules/fzstd/', import.meta.url));
const dist = new URL('../dist/', import.meta.url);
const [key] = readdirSync(`${store}/k2-std`);
// The unpacker takes windows up to 32 MB, which is 2 to the power of 25.
const params = { [constants.ZSTD_c_compressionLevel]: 22, [constants.ZSTD_c_windowLog]: 25 };

mkdirSync(dist, { recursive: true });
const paths = ['sysroot.k2', ...['genesis.k2', 'backing.pack', 'std.names', 'std.catalog'].map((name) => `k2-std/${key}/${name}`)];
const files = await Promise.all([['', compiler], ...paths.map((path) => [path, `${store}/${path}`])].map(async ([path, from]) => {
	const name = `${path ? path.split('/').at(-1) : 'compiler.wasm'}.zst`;
	const packed = await promisify(zstdCompress)(readFileSync(from), { params });
	writeFileSync(new URL(name, dist), packed);
	return { name, path, size: packed.length };
}));

copyFileSync(`${unpacker}esm/index.mjs`, new URL('unpack.js', dist));
const licenses = [
	['Blood, https://github.com/anomalyco/blood', ['LICENSE', 'THIRD-PARTY-NOTICES.md', 'UNICODE-LICENSE.txt'].map((name) => `${toolchain}/${name}`)],
	['fzstd, https://github.com/101arrowz/fzstd (unpack.js)', [`${unpacker}LICENSE`]]
];
writeFileSync(new URL('LICENSES.txt', dist), licenses.map(([title, texts]) => [title, ...texts.map((path) => readFileSync(path, 'utf8'))].join('\n\n')).join('\n\n'));

// Bundlers only find a file if its whole name is in the source. Written last, because the build takes
// this file as the sign that the others are there.
const lines = files.map(({ name, path, size }) => `\t{ name: '${name}', path: '${path}', size: ${size}, url: new URL('./${name}', import.meta.url).href }`);
writeFileSync(new URL('files.js', dist), `// Made by tools/pack.js.\nexport const made = '${made}';\n/** The first is the compiler, and the others are the standard library. */\nexport const files = [\n${lines.join(',\n')}\n];\n`);
