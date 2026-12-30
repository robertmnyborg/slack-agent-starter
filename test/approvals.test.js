import assert from "node:assert/strict";
import { test } from "node:test";
import { createApprovals } from "../src/approvals.js";

function setup() {
  const ran = [];
  const approvals = createApprovals({ approvers: ["UBOSS"], actions: { save: async (input) => ran.push(input) } });
  return { ran, approvals, id: approvals.propose("save", { a: 1 }) };
}

test("an approver's click runs exactly what was proposed, once", async () => {
  const { ran, approvals, id } = setup();
  const both = await Promise.all([approvals.decide(id, "UBOSS", true), approvals.decide(id, "UBOSS", true)]);
  assert.deepEqual(both.map((r) => r.status), ["done", "gone"]);
  assert.deepEqual(ran, [{ a: 1 }]);
});

test("anyone else's click does nothing and leaves the request open", async () => {
  const { ran, approvals, id } = setup();
  assert.equal((await approvals.decide(id, "UOTHER", true)).status, "forbidden");
  assert.deepEqual(ran, []);
  assert.equal((await approvals.decide(id, "UBOSS", true)).status, "done");
});

test("cancel runs nothing", async () => {
  const { ran, approvals, id } = setup();
  assert.equal((await approvals.decide(id, "UBOSS", false)).status, "cancelled");
  assert.deepEqual(ran, []);
});
