# Design

## Context

The causal relation dialog resolves its answers through the decision tree in `src/features/relations/models/decisionTree.ts`. Its `CONSTITUTIVELY_UPSTREAM` leaf resolves straight to RO:0012009, with no direction or directness question. The dialog's suggested-relation label comes from the bundled relation list (`globalKnownRelations`), which has no RO:0019004 entry yet. Graph line labels come from the server's `property-label`.

## Goals / Non-Goals

**Goals:**
- Change the relation the `CONSTITUTIVELY_UPSTREAM` leaf resolves to, rename the choice to match it, and make the new relation display and count like the one it replaces.

**Non-Goals:**
- Any change to the dialog's questions, or any special handling for existing RO:0012009 lines.

## Decisions

**1. Rename the decision-tree relation ID instead of adding a second one.**
In `RelationId`, `CONSTITUTIVELY_UPSTREAM_OF = 'RO:0012009'` becomes `IMMEDIATELY_CONSTITUTIVELY_UPSTREAM_OF = 'RO:0019004'`, and the `CONSTITUTIVELY_UPSTREAM` leaf points at it. Nothing in the tree resolves to RO:0012009 any more, so keeping it in `RelationId` would leave an unused value.

**2. Add the shared constant and label.**
Add `Relations.IMMEDIATELY_CONSTITUTIVELY_UPSTREAM_OF = 'RO:0019004'`. Add `{ id: 'RO:0019004', label: 'immediately constitutively upstream of' }` to `globalKnownRelations`, after RO:0019002 in RO-ID order, so the dialog shows the label instead of the ID.

**3. Grey line and causal list: replace, don't add.**
In `neutralRelations` (`edgeDisplayService.ts`) and `CAUSAL_RELATIONS` (`causalConnections.ts`), the new constant replaces `Relations.CONSTITUTIVELY_UPSTREAM_OF`. With nothing left using it, `Relations.CONSTITUTIVELY_UPSTREAM_OF` is removed. Old RO:0012009 lines then draw black, and units joined only by them show up under "No causal relations", so curators can find and replace them. The bundled ontology and shape data (`relations.ts`, `shapes.json`, `shape-terms.json`) still list RO:0012009 and are left as copied.

**4. Rename only the choice's label.**
In `definitions.activityRelationship`, the label changes from "Constitutively Upstream" to "Immediately Constitutively Upstream", in title case like the other choices. The internal ID `activityRelationship:constitutivelyUpstream` and the description stay as they are, because nothing outside the dialog sees them.

## Risks / Trade-offs

- [The server's ontology or ShEx shapes may not know RO:0019004 yet] → The graph line label would show the raw ID, or the statement would be flagged. This is outside the repo; check on the dev server during the manual check.
- [Existing unit tests reference `RelationId.CONSTITUTIVELY_UPSTREAM_OF` or expect RO:0012009 from the `CONSTITUTIVELY_UPSTREAM` leaf] → Those tests will fail. Update them only after the user says go (see tasks).
