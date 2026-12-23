import type { Answer, Files, Options, Test } from './types.js';
export type { Answer, Files, Options, Test };

/**
 * Blood's compiler in a worker. The compiler is fetched for the first `load` or `check`, and stays
 * on the device after that.
 */
export class Blood {
	constructor(options?: {
		/** Hears how much of the compiler has arrived, from 0 to 1. */
		onprogress?: (part: number) => void;
	});
	/** Fetches the compiler ahead of the first check. */
	load(): Promise<void>;
	/** Checks every definition of a package, then runs its tests. */
	check(files: Files, options?: Options): Promise<Answer>;
	/** Stops the worker. The next `load` or `check` starts a new one. */
	close(): void;
}
