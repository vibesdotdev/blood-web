// Opens the compiler in Node, for tests and for building pages.
import { readFile } from 'node:fs/promises';
import { files } from '../dist/files.js';
import { decompress } from '../dist/unpack.js';
import { Compiler } from './compiler.js';

export { Compiler };

/** The compiler in this thread. `check` answers at once, and nothing else runs meanwhile. */
export async function openCompiler() {
	const [wasm, ...library] = await Promise.all(files.map(async ({ url }) => decompress(await readFile(new URL(url)))));
	return Compiler.open(wasm, files.slice(1).map(({ path }, n) => [path, library[n]]));
}
