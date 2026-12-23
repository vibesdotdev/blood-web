import { files, made } from '../dist/files.js';
import { decompress } from '../dist/unpack.js';
import { Compiler } from './compiler.js';

const SHELF = 'blood-web-';
const total = files.reduce((sum, file) => sum + file.size, 0);
let arrived = 0;

/** Keeps the compiler on this device, where the browser allows that. All sites of one origin share it. */
async function open_shelf() {
	if (!self.caches) return;
	const name = SHELF + made;
	const others = (await caches.keys()).filter((key) => key.startsWith(SHELF) && key !== name);
	// Another site of this origin may still use the version before this one.
	for (const old of others.slice(0, -1)) await caches.delete(old);
	return caches.open(name);
}

async function load({ name, url }, shelf) {
	const key = `https://blood-web.invalid/${made}/${name}`;
	const saved = await shelf?.match(key);
	const response = saved ?? (await fetch(url));
	if (!response.ok) throw Error(`The compiler didn't arrive (${response.status}).`);
	const parts = [];
	const reader = response.body.getReader();
	for (let { done, value } = await reader.read(); !done; { done, value } = await reader.read()) {
		parts.push(value);
		arrived += value.length;
		self.postMessage({ progress: arrived / total });
	}
	const packed = new Uint8Array(await new Blob(parts).arrayBuffer());
	const bytes = decompress(packed);
	// Only a whole file is worth keeping. A full disk just means that it is fetched again next time.
	if (!saved) await shelf?.put(key, new Response(packed)).catch(console.warn);
	return bytes;
}

async function open() {
	const shelf = await open_shelf().catch(console.warn);
	const [wasm, ...library] = await Promise.all(files.map((file) => load(file, shelf)));
	return Compiler.open(wasm, files.slice(1).map(({ path }, n) => [path, library[n]]));
}

const compiler = open();
compiler.catch((error) => self.postMessage({ broken: error.message }));

self.onmessage = async ({ data: { id, files, options } }) => {
	let blood;
	try {
		blood = await compiler;
	} catch {
		return; // said above
	}
	try {
		self.postMessage({ id, answer: files && blood.check(files, options) });
	} catch (error) {
		self.postMessage({ broken: error.message });
	}
};
