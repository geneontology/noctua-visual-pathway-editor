# Design

## Context

Everything about which relations a row may have comes from one table, `canInsertEntity` in `src/features/gocam/data/insertMenuConfig.ts`. Each entry is a (parent type, predicate, target type) triple with a menu label, a row label (`nodeLabel`), a weight, a display group and a `showInMenu` flag. The same table drives:

- the "+" menu on a protein complex row (create form and activity table), via `getInsertMenuItems`;
- row labels when an existing activity is loaded (`getRelationRowLabel`);
- row ordering and display group (`getInsertWeight`, `getDisplayGroup`);
- whether a loaded statement belongs to an activity, via `isEdgeShapeAllowed` in `graphServices.ts`. A statement that matches no entry is left out of the activity and counts as an orphaned relation in the validation errors.

The protein complex entries today are "has part" Gene Product (shown) and "has part" Protein Complex (hidden). Labels for predicates come from `SHAPE_TERM_LABELS` through `predicate()`, which falls back to the raw ID.

## Goals / Non-Goals

**Goals:**
- Offer the two component relations, and drop "has part" from protein complexes entirely.

**Non-Goals:**
- Any display or handling of leftover "has part" statements beyond what the validation errors already do.
- Touching `nodeCategories.proteinContainingComplex.hasPart`. Nothing reads it.
- Changing the bundled `shapes.json` / `shape-terms.json`. Nothing imports them at runtime.

## Decisions

**1. Replace both "has part" entries with the two component entries.**
The protein complex list becomes:

| label | nodeLabel | predicate | target | showInMenu |
|---|---|---|---|---|
| has active component | (Protein Complex) has active component (GP) | RO:0019005 | Gene Product | true |
| has accessory component | (Protein Complex) has accessory component (GP) | RO:0019006 | Gene Product | true |

Both are one-to-many, weight 3, GP display group. Active comes first in the menu.
*Alternative:* keep hidden "has part" entries so old statements still load. Rejected: it's harder to maintain, nested complexes aren't allowed, and leftover statements are better fixed in the graph editor, which the validation errors point curators to.

**2. Labels come from `SHAPE_TERM_LABELS`.**
Add `RO:0019005` "has active component" and `RO:0019006` "has accessory component" next to the other relation terms.

**3. Constants.**
Add `HAS_ACTIVE_COMPONENT = 'RO:0019005'` and `HAS_ACCESSORY_COMPONENT = 'RO:0019006'` to `Relations`. `HAS_PART` stays because other code still uses it (`nodeCategories`).

**4. The recursion rule uses the component relations.**
In `isRecursiveInsertion`, the two `HAS_PART` checks become membership in a `COMPLEX_PART_RELATIONS` set: has active component, has accessory component.

**5. No form or save code changes.**
Saving already writes each row's `predicate.id`. The title lookup (`findGeneProductLabel`) walks the tree by category, not predicate.

## Risks / Trade-offs

- [Models the migration skips (Reactome, complexes that enable nothing, nested complexes) lose their complex parts in the editor and gain validation errors] → Intended. Curators fix them in the graph editor.
- [The server's ShEx shapes may not allow RO:0019005/6 from a complex yet] → Saved statements would show as data model violations. Check on the dev server during the manual check.
- [Existing tests assert "has part" under a complex] → Update them to the new relations.
