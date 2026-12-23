// The compiler in Node. `npm run build` has to run first.
import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { openCompiler } from 'blood-web/node';

const counter = `namespace app

pub struct State { count: i64 }
pub enum Event { Add, Reset }

pub fn update(mut state: State, event: Event) {
    match event {
        .Add => { state.count += 1 }
        .Reset => { state.count = 0 }
    }
}
`;
const tests = (count) => `namespace app

test "counts" {
    let state = State { count: 0 }
    update(mut state, .Add)
    update(mut state, .Add)
    assert state.count == ${count}
}
`;

let blood;
before(async () => { blood = await openCompiler(); });

test('accepts correct code and runs its tests', () => {
	const answer = blood.check({ 'app.blood': counter, 'app_tests.blood': tests(2) });
	assert.equal(answer.ok, true);
	assert.deepEqual(answer.diagnostics, []);
	assert.deepEqual(answer.tests, [{ name: 'counts', passed: true, message: '' }]);
	assert.equal(answer.receipt.ok, true);
});

test('says which test fails', () => {
	const answer = blood.check({ 'app.blood': counter, 'app_tests.blood': tests(3) });
	assert.equal(answer.ok, true);
	assert.deepEqual(answer.tests, [{ name: 'counts', passed: false, message: 'assertion_failed: 2 != 3' }]);
});

test('refuses a type error, with its place', () => {
	const answer = blood.check({ 'app.blood': 'namespace app\n\npub fn one() -> i64 { "one" }\n' });
	assert.equal(answer.ok, false);
	assert.deepEqual(answer.tests, []);
	assert.equal(answer.receipt, null);
	assert.match(answer.diagnostics.join('\n'), /app\.blood:3/);
});

test('refuses a syntax error', () => {
	const answer = blood.check({ 'app.blood': 'namespace app\n\npub fn one( -> i64 { 1 }\n' });
	assert.equal(answer.ok, false);
	assert.match(answer.diagnostics.join('\n'), /app\.blood/);
});

test('checks code that no test uses', () => {
	assert.equal(blood.check({ 'app.blood': 'namespace app\n\npriv fn unused() -> i64 { missing() }\n' }).ok, false);
});

test('takes several files, another name, and text in any script', () => {
	const answer = blood.check({
		'greet.blood': 'namespace shop\n\npub fn greet(name: str) -> str { "Grüße, $name 🩸" }\n',
		'twice.blood': 'namespace shop\n\npub fn twice(name: str) -> str { "${greet(name)} ${greet(name)}" }\n',
		'shop_tests.blood': 'namespace shop\n\ntest "greets" { assert twice("你") == "Grüße, 你 🩸 Grüße, 你 🩸" }\n'
	}, { name: 'shop' });
	assert.deepEqual(answer.diagnostics, []);
	assert.deepEqual(answer.tests, [{ name: 'greets', passed: true, message: '' }]);
});

test('stops code that never ends, and goes on', () => {
	const spin = 'namespace app\n\npub fn spin() -> u64 {\n    let n: u64 = 0\n    while true { n = 0 }\n    n\n}\n';
	const started = performance.now();
	const answer = blood.check({ 'app.blood': spin, 'app_tests.blood': 'namespace app\n\ntest "ends" { assert spin() == 1 }\n' }, { limit: 300 });
	assert.deepEqual(answer.tests, [{ name: 'ends', passed: false, message: 'It ran for more than 300 ms.' }]);
	assert.ok(performance.now() - started < 5000);
	assert.equal(blood.check({ 'app.blood': counter, 'app_tests.blood': tests(2) }).tests[0].passed, true);
});
