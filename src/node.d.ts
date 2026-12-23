import type { Answer, Files, Options, Test } from './types.js';
export type { Answer, Files, Options, Test };

export class Compiler {
	private constructor();
	/** Checks every definition of a package, then runs its tests. */
	check(files: Files, options?: Options): Answer;
}

/** The compiler in this thread. `check` answers at once, and nothing else runs meanwhile. */
export function openCompiler(): Promise<Compiler>;
