/** Blood's compiler in a worker, so that a page stays smooth while it works. */
export class Blood {
	#worker;
	#asked = new Map();
	#last = 0;
	#onprogress;

	constructor({ onprogress } = {}) {
		this.#onprogress = onprogress;
	}

	/** Fetches the compiler, if that hasn't happened yet. */
	load() {
		return this.#ask({});
	}

	/** Checks every definition of a package, then runs its tests. */
	check(files, options) {
		return this.#ask({ files: { ...files }, options });
	}

	close() {
		this.#stop(Error('The compiler was closed.'));
	}

	#ask(message) {
		if (!this.#worker) {
			this.#worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
			this.#worker.onmessage = ({ data }) => this.#hear(data);
			this.#worker.onerror = (event) => this.#stop(Error(event.message || "The compiler didn't start."));
		}
		const id = ++this.#last;
		return new Promise((resolve, reject) => {
			this.#asked.set(id, { resolve, reject });
			this.#worker.postMessage({ id, ...message });
		});
	}

	#hear({ progress, id, answer, broken }) {
		if (progress !== undefined) this.#onprogress?.(progress);
		else if (broken) this.#stop(Error(broken));
		else {
			this.#asked.get(id).resolve(answer);
			this.#asked.delete(id);
		}
	}

	/** What a crash leaves behind can't be trusted, so the next check gets a new worker. */
	#stop(error) {
		this.#worker?.terminate();
		this.#worker = undefined;
		const asked = [...this.#asked.values()];
		this.#asked.clear();
		for (const { reject } of asked) reject(error);
	}
}
