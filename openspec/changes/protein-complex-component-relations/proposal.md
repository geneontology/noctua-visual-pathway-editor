# Proposal

## Why

RO added two relations for the members of a protein complex: RO:0019005 "has active component" and RO:0019006 "has accessory component". Curators need to pick between them instead of the generic "has part" when adding gene products to a complex (#311). Existing "has part" statements on enabling complexes are being migrated to "has active component" in a separate data migration, and "has part" is no longer allowed for complex members. Both are targeted for the Dec 3 release.

## What Changes

- The protein complex row's "+" button offers **"has active component"** and **"has accessory component"** (Gene Product) instead of "has part". This applies in both the create form and the activity table used to edit an existing activity.
- Parts added this way are labelled "(Protein Complex) has active component (GP)" and "(Protein Complex) has accessory component (GP)".
- **BREAKING:** the editor drops "has part" for protein complexes entirely. That covers gene products and nested complexes, which are not allowed. Existing "has part" statements the migration leaves behind are no longer shown under the complex, and they count in the validation errors so the curator fixes the model in the graph editor.
- The rule that prevents recursive complex nesting uses the two new relations: a gene product reached through either one is not offered "part of" a protein complex.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `activity-editing`: the protein complex "+" menu offers the two component relations; the row labels change; "has part" is no longer recognised under a complex; the multi-valued and no-recursion rules name the new relations.

## Out of scope

- Migrating existing "has part" statements, which is handled by the separate model migration.
- Changing the relation of an existing part in place.
- The pathway preview's display of the new relations, which is tracked in that repo.
- The new causal relation from #295, which is a separate change.

## Impact

- `src/@noctua.core/models/relations.ts`: two new relation constants.
- `src/features/gocam/data/shapeTerms.ts`: labels for the two new relations.
- `src/features/gocam/data/insertMenuConfig.ts`: protein complex menu entries, row labels and the recursion rule. The same table decides whether a loaded statement belongs to an activity, so removing "has part" from it is what turns old statements into validation errors.
- Existing unit tests and fixtures that expect "has part" under a complex will no longer match.
