# Agent Instructions

Before changing code:

1. Read `docs/README.md`.
2. Read the active `docs/work-items/active/<feature>/FEATURE_PACKET.md`.
3. Read only the linked product, design, research, architecture, and decision context.
4. Inspect existing code and checks before editing.

Rules:

- Implement only `code-ready` scope or an explicitly scoped maintenance request.
- Preserve existing user work and useful behavior.
- Do not invent product scope, data ownership, entitlements, safety, privacy, or visual direction.
- Keep evidence, decisions, plans, and verified status separate.
- Never report planned work as complete.
- Do not add secrets, customer data, raw recordings, frame dumps, or generated dependencies.
- Use the smallest suitable platform-native or framework-standard solution.
- Run the checks named in the feature packet and repository.
- Write results to the feature packet.
- Update `docs/engineering/IMPLEMENTATION_STATUS.md` only with verified evidence.

## Local checkpoints and resume

- For long or multi-phase work, maintain `.codex-state/STATE.md` in this worktree. Skip short, independent tasks. Use `.codex-state/<task-id>/STATE.md` for concurrent tasks so each has one writer. Keep state locally excluded from Git.
- Update after milestones, before phase changes and before large batches. Record task ID, goal, constraints, acceptance, worktree/branch/HEAD, relevant edits, decisions, completed vs verified work, evidence paths, unknowns, blockers, pending work and one executable next step. For multiple agents track each unit's owner, status, result and proof. Omit secrets, transcripts and raw logs.
- On resume read the matching checkpoint before discovery. Check HEAD, status and relevant diffs against its evidence. Recover missing or stale details narrowly, mark uncertainty and continue the next unfinished step. Recheck only invalidated evidence. Do not repeat verified audits, suites or agent batches.

