# Tasks

## 1. Relation constants and labels

- [x] 1.1 Add `HAS_ACTIVE_COMPONENT = 'RO:0019005'` and `HAS_ACCESSORY_COMPONENT = 'RO:0019006'` to `Relations` in `src/@noctua.core/models/relations.ts`. Verify with `npm run type-check`.
- [x] 1.2 Add `RO:0019005` "has active component" and `RO:0019006` "has accessory component" to `SHAPE_TERM_LABELS` in `src/features/gocam/data/shapeTerms.ts`, next to `BFO:0000051`. Verify with `npm run type-check`.

## 2. Protein complex menu entries

- [x] 2.1 In `canInsertEntity[PROTEIN_CONTAINING_COMPLEX]` (`src/features/gocam/data/insertMenuConfig.ts`), replace both "has part" entries (Gene Product and Protein Complex) with the "has active component" and "has accessory component" Gene Product entries, in that order. Verify with `npm run type-check`.
- [x] 2.2 Replace the two `HAS_PART` checks in `isRecursiveInsertion` with membership in a `COMPLEX_PART_RELATIONS` set (has active component, has accessory component). Verify with `npm run type-check`.
- [x] 2.3 Run `npx vitest run`. Update tests that fail only because they expect "has part" under a complex to the new relations; report what changed. Any other failure is a regression to fix.

## 3. Verification

- [x] 3.1 Run `npm run type-check` and `npm run lint` and confirm no new errors.
- [ ] 3.2 Manual browser check (`npm run dev`, open a model with a `barista_token`):
  - Drag **PROTEIN COMPLEX** onto the canvas. Click "+" on the protein complex row. The menu offers "has active component" then "has accessory component", and no "has part".
  - Add one of each. The rows read "(Protein Complex) has active component (GP)" and "(Protein Complex) has accessory component (GP)". Their menus do not offer "part of" (Protein Complex).
  - Fill the complex, both gene products, the MF and evidence, then Save. Open the saved activity: both rows load with those labels and add no validation errors.
  - In the activity table, click "+" on the complex, add a "has accessory component" gene product and save. The new row appears with the accessory label.
  - Open a model whose complex still uses "has part". Its parts are not listed under the complex, and the validation error count includes them.

## Workflow follow-up

- Archive the change after review so the `activity-editing` delta merges into the main spec.
