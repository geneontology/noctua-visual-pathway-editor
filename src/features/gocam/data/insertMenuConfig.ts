import { RootTypes } from '../models/cam'
import { Relations } from '@/@noctua.core/models/relations'
import { predicate } from './shapeTerms'

export enum Cardinality {
  ONE_TO_ONE = 'oneToOne',
  ONE_TO_MANY = 'oneToMany',
}

export enum DisplayGroup {
  GP = 'gp',
  MF = 'mf',
  /** has input — renders directly below the molecular function, before BP/CC */
  MF_INPUT = 'mfInput',
  BP = 'bp',
  CC = 'cc',
  /** Function-level relations (happens during) that render after BP/CC */
  MF_EXTRA = 'mfExtra',
}

/** Per-section ordering of group cards (lower = renders first) */
export const GROUP_ORDER: Record<DisplayGroup, number> = {
  [DisplayGroup.GP]: 0,
  [DisplayGroup.MF]: 0,
  [DisplayGroup.MF_INPUT]: 5,
  [DisplayGroup.BP]: 10,
  [DisplayGroup.CC]: 20,
  [DisplayGroup.MF_EXTRA]: 30,
}

/** Default group when a node has no parent edge — derived from its category */
const ROOT_GROUP_BY_CATEGORY: Record<string, DisplayGroup> = {
  [RootTypes.MOLECULAR_FUNCTION]: DisplayGroup.MF,
  [RootTypes.MOLECULAR_ENTITY]: DisplayGroup.GP,
  [RootTypes.PROTEIN_CONTAINING_COMPLEX]: DisplayGroup.GP,
  [RootTypes.BIOLOGICAL_PROCESS]: DisplayGroup.BP,
  [RootTypes.CELLULAR_COMPONENT]: DisplayGroup.CC,
  [RootTypes.ANATOMICAL_ENTITY]: DisplayGroup.CC,
  [RootTypes.CELL_TYPE]: DisplayGroup.CC,
  [RootTypes.CHEMICAL_ENTITY]: DisplayGroup.GP,
}

export interface InsertMenuItem {
  /** Edge label shown in the insert menu (e.g. "part of"). */
  label: string
  /**
   * Edge-led row title for the form (e.g. "part of (BP)"). A relation row reads by
   * its edge + object, not just its target type — otherwise a `has input` Gene
   * Product row is indistinguishable from the `enabled by` Gene Product row.
   * Omitted for the `enabled by` enabler, which keeps its Gene Product / Chemical
   * section label.
   */
  nodeLabel?: string
  rangeLabel: string
  targetType: string
  /**
   * Root-type closures the term search should span, when the relation accepts more
   * than the single `targetType`. `has input` accepts a Gene Product OR a Protein
   * Complex, so its search unions both closures. Defaults to `[targetType]`.
   */
  searchRootTypes?: string[]
  predicate: { id: string; label: string }
  showInMenu: boolean
  weight: number
  cardinality: Cardinality
  displayGroup: DisplayGroup
}

export const canInsertEntity: Record<string, InsertMenuItem[]> = {
  [RootTypes.MOLECULAR_ENTITY]: [
    {
      label: 'part of',
      nodeLabel: '(GP) part of (Protein Complex)',
      rangeLabel: 'Protein Complex',
      targetType: RootTypes.PROTEIN_CONTAINING_COMPLEX,
      predicate: predicate(Relations.PART_OF),
      showInMenu: true,
      weight: 3,
      cardinality: Cardinality.ONE_TO_MANY,
      displayGroup: DisplayGroup.GP,
    },
  ],

  [RootTypes.PROTEIN_CONTAINING_COMPLEX]: [
    {
      label: 'has active component',
      nodeLabel: '(Protein Complex) has active component (GP)',
      rangeLabel: 'Gene Product',
      targetType: RootTypes.MOLECULAR_ENTITY,
      predicate: predicate(Relations.HAS_ACTIVE_COMPONENT),
      showInMenu: true,
      weight: 3,
      cardinality: Cardinality.ONE_TO_MANY,
      displayGroup: DisplayGroup.GP,
    },
    {
      label: 'has accessory component',
      nodeLabel: '(Protein Complex) has accessory component (GP)',
      rangeLabel: 'Gene Product',
      targetType: RootTypes.MOLECULAR_ENTITY,
      predicate: predicate(Relations.HAS_ACCESSORY_COMPONENT),
      showInMenu: true,
      weight: 3,
      cardinality: Cardinality.ONE_TO_MANY,
      displayGroup: DisplayGroup.GP,
    },
  ],

  [RootTypes.MOLECULAR_FUNCTION]: [
    {
      label: 'enabled by',
      rangeLabel: 'Gene Product',
      targetType: RootTypes.MOLECULAR_ENTITY,
      predicate: predicate(Relations.ENABLED_BY),
      showInMenu: false,
      weight: 2,
      cardinality: Cardinality.ONE_TO_ONE,
      displayGroup: DisplayGroup.GP,
    },
    {
      label: 'enabled by',
      rangeLabel: 'Protein Complex',
      targetType: RootTypes.PROTEIN_CONTAINING_COMPLEX,
      predicate: predicate(Relations.ENABLED_BY),
      showInMenu: false,
      weight: 2,
      cardinality: Cardinality.ONE_TO_ONE,
      displayGroup: DisplayGroup.GP,
    },
    {
      label: 'part of',
      nodeLabel: '(MF) part of (BP)',
      rangeLabel: 'Biological Process',
      targetType: RootTypes.BIOLOGICAL_PROCESS,
      predicate: predicate(Relations.PART_OF),
      showInMenu: true,
      weight: 10,
      cardinality: Cardinality.ONE_TO_ONE,
      displayGroup: DisplayGroup.BP,
    },
    {
      label: 'occurs in',
      nodeLabel: '(MF) occurs in (CC)',
      rangeLabel: 'Cellular Component',
      targetType: RootTypes.CELLULAR_COMPONENT,
      predicate: predicate(Relations.OCCURS_IN),
      showInMenu: true,
      weight: 20,
      cardinality: Cardinality.ONE_TO_ONE,
      displayGroup: DisplayGroup.CC,
    },
    {
      label: 'has input',
      nodeLabel: 'has input (Gene Product/Protein Complex)',
      rangeLabel: 'Gene Product/Protein Complex',
      targetType: RootTypes.MOLECULAR_ENTITY,
      searchRootTypes: [RootTypes.MOLECULAR_ENTITY, RootTypes.PROTEIN_CONTAINING_COMPLEX],
      predicate: predicate(Relations.HAS_INPUT),
      showInMenu: true,
      weight: 5,
      cardinality: Cardinality.ONE_TO_MANY,
      displayGroup: DisplayGroup.MF_INPUT,
    },
    // A has input value may be a protein complex. The menu shows the single item above
    // (whose search spans both); this hidden twin exists so a complex input is grouped,
    // weighted and labelled as a has input — its target resolves to the complex category,
    // which the display resolvers key on. Mirrors the enabled by GP/complex pair.
    {
      label: 'has input',
      nodeLabel: 'has input (Gene Product/Protein Complex)',
      rangeLabel: 'Gene Product/Protein Complex',
      targetType: RootTypes.PROTEIN_CONTAINING_COMPLEX,
      predicate: predicate(Relations.HAS_INPUT),
      showInMenu: false,
      weight: 5,
      cardinality: Cardinality.ONE_TO_MANY,
      displayGroup: DisplayGroup.MF_INPUT,
    },
    {
      label: 'happens during',
      nodeLabel: 'happens during (Biological Phase/Stage/Plant Stage)',
      rangeLabel: 'Biological Phase/Stage',
      targetType: RootTypes.BIOLOGICAL_PHASE,
      predicate: predicate(Relations.HAPPENS_DURING),
      showInMenu: true,
      weight: 40,
      cardinality: Cardinality.ONE_TO_ONE,
      displayGroup: DisplayGroup.MF_EXTRA,
    },
  ],

  [RootTypes.BIOLOGICAL_PROCESS]: [
    {
      label: 'part of',
      nodeLabel: 'part of (BP)',
      rangeLabel: 'Biological Process',
      targetType: RootTypes.BIOLOGICAL_PROCESS,
      predicate: predicate(Relations.PART_OF),
      showInMenu: true,
      weight: 10,
      cardinality: Cardinality.ONE_TO_ONE,
      displayGroup: DisplayGroup.BP,
    },
  ],

  [RootTypes.CELLULAR_COMPONENT]: [
    {
      label: 'part of',
      nodeLabel: 'part of (CC/Cell/Anatomy/Organism)',
      rangeLabel: 'Cell/Anatomy/Organism',
      targetType: RootTypes.ANATOMICAL_ENTITY,
      predicate: predicate(Relations.PART_OF),
      showInMenu: true,
      weight: 40,
      cardinality: Cardinality.ONE_TO_ONE,
      displayGroup: DisplayGroup.CC,
    },
  ],

  [RootTypes.CELL_TYPE]: [
    {
      label: 'part of',
      nodeLabel: 'part of (CC/Cell/Anatomy/Organism)',
      rangeLabel: 'Cell/Anatomy/Organism',
      targetType: RootTypes.ANATOMICAL_ENTITY,
      predicate: predicate(Relations.PART_OF),
      showInMenu: true,
      weight: 40,
      cardinality: Cardinality.ONE_TO_ONE,
      displayGroup: DisplayGroup.CC,
    },
  ],

  [RootTypes.ANATOMICAL_ENTITY]: [
    {
      label: 'part of',
      nodeLabel: 'part of (CC/Cell/Anatomy/Organism)',
      rangeLabel: 'Cell/Anatomy/Organism',
      targetType: RootTypes.ANATOMICAL_ENTITY,
      predicate: predicate(Relations.PART_OF),
      showInMenu: true,
      weight: 40,
      cardinality: Cardinality.ONE_TO_ONE,
      displayGroup: DisplayGroup.CC,
    },
  ],

  [RootTypes.CHEMICAL_ENTITY]: [
    {
      label: 'located in',
      nodeLabel: 'located in (CC)',
      rangeLabel: 'Cellular Component',
      targetType: RootTypes.CELLULAR_COMPONENT,
      predicate: predicate(Relations.LOCATED_IN),
      showInMenu: true,
      weight: 20,
      cardinality: Cardinality.ONE_TO_ONE,
      displayGroup: DisplayGroup.CC,
    },
  ],
}

/**
 * Edge-led row title for a relation, resolved by (parent, predicate, target).
 * Returns undefined for relations without a configured nodeLabel (e.g. the
 * `enabled by` enabler), so the caller falls back to the target/category label.
 */
export function getRelationRowLabel(
  parentType: string,
  predicateId: string,
  targetType: string
): string | undefined {
  const items = canInsertEntity[parentType] ?? []
  const exact = items.find(i => i.predicate.id === predicateId && i.targetType === targetType)
  if (exact?.nodeLabel) return exact.nodeLabel
  // Fall back to a predicate-only match within the parent — covers targets that
  // resolve to a sibling type not listed as the canonical menu target (e.g.
  // happens during → uberon/plant stage, has input → protein complex).
  return items.find(i => i.predicate.id === predicateId)?.nodeLabel
}

export interface UsedEdge {
  predicateId: string
  targetType: string
}

/**
 * Look up the configured weight for a (parent, predicate, targetType) triple.
 * Used to sort children of a node in the same order the old graph editor did.
 * Returns Infinity for unknown combos so they sort to the bottom.
 */
export function getInsertWeight(
  parentType: string,
  predicateId: string,
  targetType: string
): number {
  const items = canInsertEntity[parentType] ?? []
  const match = items.find(i => i.predicate.id === predicateId && i.targetType === targetType)
  return match?.weight ?? Number.POSITIVE_INFINITY
}

/**
 * Resolve the displayGroup card a node belongs to.
 * - With a parent edge: looks up the (parent, predicate, target) entry in canInsertEntity.
 * - Without (root nodes): falls back to the category's natural group.
 */
export function getDisplayGroup(
  parentCategory: string | null,
  predicateId: string | null,
  targetCategory: string
): DisplayGroup | null {
  if (parentCategory && predicateId) {
    const items = canInsertEntity[parentCategory] ?? []
    const match = items.find(
      i => i.predicate.id === predicateId && i.targetType === targetCategory
    )
    if (match) return match.displayGroup
  }
  return ROOT_GROUP_BY_CATEGORY[targetCategory] ?? null
}

/**
 * Returns the items insertable from a parent of the given type, after dropping:
 * - items hidden via showInMenu: false
 * - oneToOne items whose (predicate, targetType) is already used on the parent
 * - protein-complex/GP recursive insertions, suppressed based on how the parent
 *   was reached (see filterRecursiveInsertions)
 */
export function getInsertMenuItems(
  parentType: string,
  used: UsedEdge[] = [],
  reachedViaPredicateId?: string
): InsertMenuItem[] {
  const items = canInsertEntity[parentType] ?? []
  return items.filter(item => {
    if (!item.showInMenu) return false
    if (item.cardinality === Cardinality.ONE_TO_ONE) {
      const exists = used.some(
        e => e.predicateId === item.predicate.id && e.targetType === item.targetType
      )
      if (exists) return false
    }
    if (isRecursiveInsertion(item, reachedViaPredicateId)) return false
    return true
  })
}

/** Relations from a protein complex to its member gene products. */
const COMPLEX_PART_RELATIONS = new Set<string>([
  Relations.HAS_ACTIVE_COMPONENT,
  Relations.HAS_ACCESSORY_COMPONENT,
])

function isRecursiveInsertion(
  item: InsertMenuItem,
  reachedViaPredicateId: string | undefined
): boolean {
  if (
    reachedViaPredicateId !== undefined &&
    COMPLEX_PART_RELATIONS.has(reachedViaPredicateId) &&
    item.predicate.id === Relations.PART_OF &&
    item.targetType === RootTypes.PROTEIN_CONTAINING_COMPLEX
  ) return true
  if (
    reachedViaPredicateId === Relations.PART_OF &&
    COMPLEX_PART_RELATIONS.has(item.predicate.id) &&
    item.targetType === RootTypes.MOLECULAR_ENTITY
  ) return true
  return false
}
