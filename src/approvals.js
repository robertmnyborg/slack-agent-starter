// The model can only propose a change. This file holds the proposal until a
// named approver clicks, then code runs exactly what was shown to them.
import { randomUUID } from "node:crypto";

export function createApprovals({ approvers, actions }) {
  const pending = new Map();
  return {
    propose(action, input) {
      const id = randomUUID();
      pending.set(id, { action, input });
      return id;
    },
    async decide(id, userId, approved) {
      if (!approvers.includes(userId)) return { status: "forbidden" };
      const proposal = pending.get(id);
      if (!proposal) return { status: "gone" };
      pending.delete(id); // before running, so a double click cannot run it twice
      if (!approved) return { status: "cancelled" };
      await actions[proposal.action](proposal.input);
      return { status: "done" };
    },
  };
}
