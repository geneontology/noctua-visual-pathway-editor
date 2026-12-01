# Proposal

## Why

RO added a new relation, RO:0019004 "immediately constitutively upstream of", which replaces RO:0012009 "constitutively upstream of" for causal relations between activities (#295). Today the causal relation dialog saves Constitutively Upstream as RO:0012009, so curators cannot create the new relation.

## What Changes

- Selecting **Constitutively Upstream** between two activity units resolves to "immediately constitutively upstream of" (RO:0019004) instead of "constitutively upstream of" (RO:0012009). The dialog's questions stay as they are: no Effect Direction or Directness question for Constitutively Upstream.
- The suggested causal relation shows the label "immediately constitutively upstream of", not the raw ID.
- A line saved with the new relation is grey, like the other neutral causal relations.
- RO:0019004 counts as a causal relation in the "No causal relations" check, so units joined only by it are not flagged.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `activity-relations`: Constitutively Upstream resolves to RO:0019004; its line is grey.
- `model-analysis`: the causal relation list used by the "No causal relations" check includes "immediately constitutively upstream of".

## Out of scope

- Any other new RO relations (e.g. the protein complex "has active/accessory component" relations, tracked separately in #311).
- Migrating existing RO:0012009 statements in saved models, and any special handling for them in the dialog.
- Changing the dialog's questions or the default selection for a new relation (still Regulation, Positive, Direct).

## Impact

- `src/features/relations/models/decisionTree.ts`: relation ID and the Constitutively Upstream leaf.
- `src/@noctua.core/models/relations.ts` and `src/@noctua.core/data/relations.ts`: new relation constant and label.
- `src/features/pathway/graph/edgeDisplayService.ts` (grey line) and `src/features/gocam/services/causalConnections.ts` (causal list).
- Existing unit tests that expect Constitutively Upstream to resolve to RO:0012009 will no longer match.
