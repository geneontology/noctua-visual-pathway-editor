# Design

## Context

The causal relation dialog resolves its answers through the decision tree in `src/features/relations/models/decisionTree.ts`. Constitutively Upstream is a leaf there that resolves straight to RO:0012009, with no direction or directness question. The dialog's suggested-relation label comes from the bundled relation list (`globalKnownRelations`), which has no RO:0019004 entry yet. Graph line labels come from the server's `property-label`.

## Goals / Non-Goals

**Goals:**
- Change only the relation the Constitutively Upstream leaf resolves to, and make the new relation display and count like the one it replaces.

**Non-Goals:**
- Any change to the dialog's questions, or to how existing RO:0012009 lines open or display.

## Decisions

**1. Rename the decision-tree relation ID instead of adding a second one.**
In `RelationId`, `CONSTITUTIVELY_UPSTREAM_OF = 'RO:0012009'` becomes `IMMEDIATELY_CONSTITUTIVELY_UPSTREAM_OF = 'RO:0019004'`, and the Constitutively Upstream leaf points at it. Nothing in the tree resolves to RO:0012009 any more, so keeping it in `RelationId` would leave an unused value.

**2. Add the shared constant and label.**
Add `Relations.IMMEDIATELY_CONSTITUTIVELY_UPSTREAM_OF = 'RO:0019004'`. Add `{ id: 'RO:0019004', label: 'immediately constitutively upstream of' }` to `globalKnownRelations`, after RO:0019002 in RO-ID order, so the dialog shows the label instead of the ID.

**3. Grey line and causal list.**
Add the new constant to `neutralRelations` (`edgeDisplayService.ts`) and to `CAUSAL_RELATIONS` (`causalConnections.ts`). The existing `Relations.CONSTITUTIVELY_UPSTREAM_OF` entries are left as they are.

## Risks / Trade-offs

- [The server's ontology or ShEx shapes may not know RO:0019004 yet] → The graph line label would show the raw ID, or the statement would be flagged. This is outside the repo; check on the dev server during the manual check.
- [Existing unit tests reference `RelationId.CONSTITUTIVELY_UPSTREAM_OF` or expect RO:0012009 from Constitutively Upstream] → Those tests will fail. Update them only after the user says go (see tasks).
