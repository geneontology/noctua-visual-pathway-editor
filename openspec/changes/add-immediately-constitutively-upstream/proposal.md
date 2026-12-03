# Proposal

## Why

RO added a new relation, RO:0019004 "immediately constitutively upstream of", which replaces RO:0012009 "constitutively upstream of" for causal relations between activities (#295). Today the causal relation dialog saves its constitutively upstream choice as RO:0012009, so curators cannot create the new relation.

## What Changes

- The constitutively upstream relationship choice is renamed **Immediately Constitutively Upstream**, so it matches the relation it saves. Its description stays the same.
- Selecting **Immediately Constitutively Upstream** between two activity units resolves to "immediately constitutively upstream of" (RO:0019004) instead of "constitutively upstream of" (RO:0012009). The dialog's questions stay as they are: no Effect Direction or Directness question for it.
- The suggested causal relation shows the label "immediately constitutively upstream of", not the raw ID.
- A line saved with the new relation is grey, like the other neutral causal relations.
- RO:0019004 counts as a causal relation in the "No causal relations" check, so units joined only by it are not flagged.
- RO:0012009 is dropped: it no longer counts as a causal relation, and its lines are no longer grey. Units joined only by an old RO:0012009 line are flagged by "No causal relations", so curators can find and replace them.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `activity-relations`: the Constitutively Upstream choice is renamed Immediately Constitutively Upstream and resolves to RO:0019004; its line is grey.
- `model-analysis`: the causal relation list used by the "No causal relations" check has "immediately constitutively upstream of" in place of "constitutively upstream of".

## Out of scope

- Any other new RO relations (e.g. the protein complex "has active/accessory component" relations, tracked separately in #311).
- Migrating existing RO:0012009 statements in saved models, and any special handling for them.
- Changing the dialog's questions or the default selection for a new relation (still Regulation, Positive, Direct).

## Impact

- `src/features/relations/models/decisionTree.ts`: relation ID, the `CONSTITUTIVELY_UPSTREAM` leaf, and the choice's label.
- `src/@noctua.core/models/relations.ts` and `src/@noctua.core/data/relations.ts`: new relation constant and label.
- `src/features/pathway/graph/edgeDisplayService.ts` (grey line) and `src/features/gocam/services/causalConnections.ts` (causal list): RO:0019004 replaces RO:0012009.
- `src/@noctua.core/models/relations.ts`: `Relations.CONSTITUTIVELY_UPSTREAM_OF` is removed.
- Existing unit tests that expect the `CONSTITUTIVELY_UPSTREAM` leaf to resolve to RO:0012009 will no longer match.
