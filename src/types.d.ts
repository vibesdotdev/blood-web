/** The files of a package: a path such as `app.blood`, and the text. Tests go in `*_tests.blood`. */
export type Files = Record<string, string>;

export interface Options {
	/** The name of the package, which its files have as their namespace. `app` by default. */
	name?: string;
	/** How long one test may run, in milliseconds. 5000 by default. */
	limit?: number;
}

export interface Answer {
	/** Whether the compiler accepts the code. The tests may still fail. */
	ok: boolean;
	/** The compiler's messages, as `blood --json check` gives them. */
	diagnostics: string[];
	/** The tests that ran, sorted by name. None run if the code was refused. */
	tests: Test[];
	/** What `blood --json test --engine vm` answers, or `null` if the code was refused. */
	receipt: Record<string, any> | null;
}

export interface Test {
	name: string;
	passed: boolean;
	/** Why it failed, such as `assertion_failed: 1 != 2`. */
	message: string;
}
