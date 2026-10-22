// tests/security.decisions.spec.ts
// Test cho handler GET /decisions trong src/routes/security.routes.ts —
// finding Low cua chang hieu chuan F-W4-2 (SPEC_Hieu_chuan §9): handler tra
// level tho dang SO tu JSONL; phai chuan hoa luc doc bang normalizeLevel
// (mau (gamma) da ap cho listFlagged o YC4 attempt 2), tang ghi khong doi.
// Cung mau voi tests/security.routes.spec.ts: node:assert + ts-node, khong jest:
//   cd E-commerce-BE && npx ts-node tests/security.decisions.spec.ts
// Exit 0 + dong "ALL PASS" = dat; assert loi -> exit khac 0.
// Cach chay: ghi fixture JSONL tam, dat NCKH_DECISION_FILE tro vao fixture
// TRUOC khi import routes (DECISIONS_FILE duoc tinh luc nap module), gan
// router len app Express tam, goi HTTP that tren cong ephemeral.
import assert from "node:assert";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import express from "express";
import type { Server } from "node:http";

interface DecisionFixture {
	session_id: string;
	level?: unknown;
	decision: string;
	s1?: number | null;
	extra?: string;
}

// Thu tu ghi vao file (cu -> moi); handler tra nguoc lai (moi -> cu).
const fixtures: DecisionFixture[] = [
	{ session_id: "s-block-num", level: 2, decision: "BLOCK", s1: 0.99, extra: "keep-me" },
	{ session_id: "s-warn-num", level: 1, decision: "WARN", s1: 0.9 },
	{ session_id: "s-safe-num", level: 0, decision: "SAFE", s1: 0.1 },
	{ session_id: "s-null", level: null, decision: "SKIPPED", s1: null },
	{ session_id: "s-block-str", level: "BLOCK", decision: "BLOCK", s1: 0.98 },
	{ session_id: "s-no-level", decision: "SKIPPED" },
];

const expectedLevel: Record<string, string | null> = {
	"s-block-num": "BLOCK",
	"s-warn-num": "WARN",
	"s-safe-num": "SAFE",
	"s-null": null,
	"s-block-str": "BLOCK",
};

async function main(): Promise<void> {
	const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "nckh-decisions-"));
	const fixtureFile = path.join(tmpDir, "nckh_decisions.jsonl");
	fs.writeFileSync(fixtureFile, fixtures.map((f) => JSON.stringify(f)).join("\n") + "\n", "utf8");
	process.env.NCKH_DECISION_FILE = fixtureFile;

	// Import SAU khi dat env de DECISIONS_FILE tro dung fixture.
	const { default: securityRouter } = await import("../src/routes/security.routes");

	const app = express();
	app.use(securityRouter);
	const server: Server = await new Promise((resolve) => {
		const s = app.listen(0, "127.0.0.1", () => resolve(s));
	});
	try {
		const addr = server.address();
		assert.ok(addr && typeof addr === "object", "server address missing");
		const res = await fetch(`http://127.0.0.1:${addr.port}/decisions?limit=50`);
		assert.strictEqual(res.status, 200, `GET /decisions status = ${res.status}`);
		const body: any = await res.json();
		const decisions: any[] = body?.data?.decisions;
		assert.ok(Array.isArray(decisions), "response data.decisions is not an array");
		assert.strictEqual(decisions.length, fixtures.length, `decisions length = ${decisions.length}`);

		const byId = new Map<string, any>(decisions.map((d) => [d.session_id, d]));
		for (const [sid, expected] of Object.entries(expectedLevel)) {
			const d = byId.get(sid);
			assert.ok(d, `decision ${sid} missing from response`);
			assert.strictEqual(
				d.level,
				expected,
				`decision ${sid} level = ${JSON.stringify(d.level)}, expected ${JSON.stringify(expected)}`,
			);
			console.log(`PASS /decisions ${sid} level -> ${JSON.stringify(d.level)}`);
		}

		// Giu nguyen cac truong khac + hinh dang response.
		const block = byId.get("s-block-num");
		assert.strictEqual(block.decision, "BLOCK", "decision field changed");
		assert.strictEqual(block.s1, 0.99, "s1 field changed");
		assert.strictEqual(block.extra, "keep-me", "extra field changed");
		console.log("PASS /decisions other fields preserved (decision, s1, extra)");

		// Dong khong co truong level (vd SKIPPED do middleware ghi): khong bi them truong.
		const noLevel = byId.get("s-no-level");
		assert.ok(noLevel, "decision s-no-level missing from response");
		assert.ok(!("level" in noLevel), "level field was added to a line that had none");
		console.log("PASS /decisions line without level stays without level");

		console.log(`ALL PASS (${Object.keys(expectedLevel).length + 2} checks)`);
	} finally {
		await new Promise<void>((resolve) => server.close(() => resolve()));
		fs.rmSync(tmpDir, { recursive: true, force: true });
	}
}

main()
	.then(() => process.exit(0))
	.catch((err) => {
		console.error(err);
		process.exit(1);
	});
