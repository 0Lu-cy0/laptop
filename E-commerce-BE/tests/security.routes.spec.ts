// tests/security.routes.spec.ts
// Test toi thieu cho normalizeLevel (finding gamma) trong
// src/routes/security.routes.ts — chuan hoa level so -> nhan chu tai listFlagged().
// BE khong co ha tang jest (package.json "test" la placeholder, khong co jest
// config/spec mau trong repo), nen file nay dung node:assert va chay truc tiep
// bang ts-node (ha tang BE dang dung de chay server):
//   cd E-commerce-BE && npx ts-node tests/security.routes.spec.ts
// Exit 0 + dong "ALL PASS" = dat; assert loi -> exit khac 0.
import assert from "node:assert";
import { normalizeLevel } from "../src/routes/security.routes";

const cases: Array<[unknown, string | null]> = [
	["2", "BLOCK"],
	["1", "WARN"],
	["0", "SAFE"],
	[2, "BLOCK"],
	[1, "WARN"],
	[0, "SAFE"],
	["BLOCK", "BLOCK"],
	["warn", "WARN"],
	["SAFE", "SAFE"],
	[null, null],
	[undefined, null],
	["", null],
	["9", null],
	[9, null],
];

for (const [input, expected] of cases) {
	const got = normalizeLevel(input);
	assert.strictEqual(got, expected, `normalizeLevel(${JSON.stringify(input)}) = ${JSON.stringify(got)}, expected ${JSON.stringify(expected)}`);
	console.log(`PASS normalizeLevel(${JSON.stringify(input)}) -> ${JSON.stringify(got)}`);
}
console.log(`ALL PASS (${cases.length} cases)`);
process.exit(0);
