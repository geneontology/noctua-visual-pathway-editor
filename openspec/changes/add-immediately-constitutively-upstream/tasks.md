# Tasks

## 1. Relation constant and label

- [x] 1.1 Add `IMMEDIATELY_CONSTITUTIVELY_UPSTREAM_OF = 'RO:0019004'` to `Relations` in `src/@noctua.core/models/relations.ts`. Verify with `npm run type-check`.
- [x] 1.2 Add `{ "id": "RO:0019004", "label": "immediately constitutively upstream of", "relevant": false }` to `globalKnownRelations` in `src/@noctua.core/data/relations.ts`, right after RO:0019002. Verify with `npm run type-check`.

## 2. Decision tree

- [x] 2.1 In `src/features/relations/models/decisionTree.ts`, rename `RelationId.CONSTITUTIVELY_UPSTREAM_OF = 'RO:0012009'` to `IMMEDIATELY_CONSTITUTIVELY_UPSTREAM_OF = 'RO:0019004'` and point the `CONSTITUTIVELY_UPSTREAM` leaf at it. Verify with `npm run type-check`.
- [x] 2.2 In the same file, change the `CONSTITUTIVELY_UPSTREAM` leaf's label to "Immediately Constitutively Upstream" (Pascale's test feedback on #295). Verify with `npm run type-check`.

## 3. Graph and model checks

- [x] 3.1 Add `Relations.IMMEDIATELY_CONSTITUTIVELY_UPSTREAM_OF` to `neutralRelations` in `src/features/pathway/graph/edgeDisplayService.ts` and to `CAUSAL_RELATIONS` in `src/features/gocam/services/causalConnections.ts`. Verify with `npm run type-check`.

- [x] 3.2 Remove `Relations.CONSTITUTIVELY_UPSTREAM_OF` from `neutralRelations` and `CAUSAL_RELATIONS`, delete the constant from `src/@noctua.core/models/relations.ts`, and point the RO:0012009 rows in `tests/features/gocam/services/causalConnections.test.ts` and `tests/features/pathway/graph/edgeDisplayService.test.ts` at RO:0019004. Verify with `npm run type-check` and `npx vitest run`.

## 4. Verification

- [x] 4.1 Run `npm run type-check` and `npm run lint` and confirm no new errors.
- [x] 4.2 Run `npx vitest run tests/features/relations tests/features/gocam/services`. List each failure caused by the new behavior (e.g. tests using `RelationId.CONSTITUTIVELY_UPSTREAM_OF`, or expecting RO:0012009 from the `CONSTITUTIVELY_UPSTREAM` leaf). Report the list to the user and update those tests only after they say go. Any other failure is a regression to fix.
- [ ] 4.3 Manual browser check (`npm run dev`, open a model with a `barista_token`):
  - Drag from activity unit A to activity unit B and click **Immediately Constitutively Upstream**. No Effect Direction or Directness row shows, and the suggested causal relation reads "immediately constitutively upstream of".
  - Click **Save**. A grey line labelled "immediately constitutively upstream of" appears between A and B.
  - Double-click that line. The dialog opens with Immediately Constitutively Upstream selected.
  - With A and B joined only by the new relation, Select → "No causal relations" does not select A or B.
  - Status: saving works on the server, but the line shows the raw ID `RO:0019004`. The server doesn't return a `property-label` for it yet, so its ontology still needs updating. No client fallback, by decision. Re-check the line label once the server is updated.
- [ ] 4.4 Once the server returns the label for RO:0019004, write tests covering the new relation and confirm they pass with `npx vitest run`.

## Workflow follow-up

- Don't archive until 4.3 and 4.4 are done (waiting on the server's ontology update).
- Then archive the change so the `activity-relations` and `model-analysis` deltas merge into the main specs.
