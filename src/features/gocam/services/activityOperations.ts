import { v4 as uuidv4 } from 'uuid'
import type { TermNode, EvidenceForm } from '../models/formModels'
import type { Activity, Edge, Entity, Evidence, UserContext } from '../models/cam'
import { RootTypes } from '../models/cam'
import {
  OperationEntity,
  OperationType,
  AnnotationKey,
  ExpressionType,
} from '../models/operations'
import type { Operation } from '../models/operations'
import { formatReference, formatWithFrom } from './databaseIdentifiers'

/**
 * Find the gene product (molecular entity) label anywhere in the form tree.
 * Mirrors the old VPE `getNode(GoMolecularEntity)` lookup: the GP can sit
 * directly under `enabled by` (regular activity) or nested under a protein
 * complex via `has active component` or `has accessory component`.
 */
function findGeneProductLabel(node: TermNode): string | undefined {
  if (node.category === RootTypes.MOLECULAR_ENTITY && node.term?.label) {
    return node.term.label
  }
  for (const rel of node.relations) {
    const found = findGeneProductLabel(rel.target)
    if (found) return found
  }
  return undefined
}

/**
 * Default model title derived from the gene product, mirroring the old VPE
 * `activity.createSave().title` ("enabled by <GP>"). Returns undefined when the
 * tree has no gene product to name (e.g. molecule activities).
 */
const buildDefaultModelTitle = (root: TermNode): string | undefined => {
  const gpLabel = findGeneProductLabel(root)
  return gpLabel ? `enabled by ${gpLabel}` : undefined
}

/**
 * The title annotation for a model that has none yet, named after the first of
 * `roots` with a gene product. Null when the model already has a title or no
 * root names one.
 */
function defaultModelTitleOperation(
  roots: TermNode[],
  modelId: string,
  currentModelTitle?: string
): Operation | null {
  if (currentModelTitle?.trim()) return null

  for (const root of roots) {
    const title = buildDefaultModelTitle(root)
    if (title) {
      return {
        entity: OperationEntity.MODEL,
        operation: OperationType.ADD_ANNOTATION,
        arguments: {
          'model-id': modelId,
          values: [{ key: AnnotationKey.TITLE, value: title }],
        },
      }
    }
  }
  return null
}

/**
 * Emit the INDIVIDUAL + EDGE (+ evidence) operations for a TermNode tree.
 * No trailing STORE — callers append it after any model-level annotations.
 */
function buildActivityGraphOperations(
  root: TermNode,
  modelId: string,
  userContext?: UserContext,
  /**
   * Optional sink for the node-uid → batch-variable mapping. A region paste
   * needs it to wire relations between activities that don't exist yet: within
   * one m3Batch, an edge can name a variable assigned by an earlier operation.
   * Keyed by node uid because a relation endpoint isn't always an activity root.
   */
  varIdsByNodeUid?: Map<string, string>
): Operation[] {
  const operations: Operation[] = []
  const termVarIds = new Map<string, string>()

  function walkTerm(node: TermNode) {
    if (!node.term) return

    const varId = uuidv4()
    termVarIds.set(node.uid, varId)
    varIdsByNodeUid?.set(node.uid, varId)

    const expression = node.isComplement
      ? { type: ExpressionType.COMPLEMENT, filler: { type: ExpressionType.CLASS, id: node.term.id } }
      : { type: ExpressionType.CLASS, id: node.term.id }

    operations.push({
      entity: OperationEntity.INDIVIDUAL,
      operation: OperationType.ADD,
      arguments: {
        expressions: [expression],
        'model-id': modelId,
        'assign-to-variable': varId,
      },
    })

    for (const rel of node.relations) {
      walkTerm(rel.target)

      const parentVarId = termVarIds.get(node.uid)
      const targetVarId = termVarIds.get(rel.target.uid)
      if (!parentVarId || !targetVarId) continue

      operations.push({
        entity: OperationEntity.EDGE,
        operation: OperationType.ADD,
        arguments: {
          subject: parentVarId,
          object: targetVarId,
          predicate: rel.predicate.id,
          'model-id': modelId,
        },
      })

      addEvidenceOperations(
        operations,
        parentVarId,
        targetVarId,
        rel.predicate.id,
        rel.evidence,
        modelId,
        userContext
      )
    }
  }

  walkTerm(root)
  return operations
}

/**
 * Build Barista API operations to create a new activity from a TermNode tree.
 *
 * When the model has no title yet, a default "enabled by <GP>" title is added
 * (ported from the old VPE `addActivity`, which set the model title from the
 * first activity's gene product when `!cam.title`).
 */
export const buildCreateActivityOperations = (
  root: TermNode,
  modelId: string,
  userContext?: UserContext,
  currentModelTitle?: string
): Operation[] => {
  const operations = buildActivityGraphOperations(root, modelId, userContext)

  const titleOperation = defaultModelTitleOperation([root], modelId, currentModelTitle)
  if (titleOperation) operations.push(titleOperation)

  operations.push({
    entity: OperationEntity.MODEL,
    operation: OperationType.STORE,
    arguments: { 'model-id': modelId },
  })

  return operations
}

/** A copy of the tree with every relation's evidence dropped. */
function stripTreeEvidence(node: TermNode): TermNode {
  return {
    ...node,
    relations: node.relations.map(rel => ({
      ...rel,
      evidence: [],
      target: stripTreeEvidence(rel.target),
    })),
  }
}

/**
 * Create a whole copied region — several activities plus the relations between
 * them — in ONE m3Batch call.
 *
 * This is the same per-activity builder the Activity Form uses on save
 * (`buildCreateActivityOperations` → `buildActivityGraphOperations`); the only
 * addition is that the inter-activity relations are wired by batch variable, so
 * nothing needs to exist on the server first and there is no second round trip.
 *
 * A relation whose endpoint didn't make it into any copied tree is dropped
 * rather than emitted with a dangling reference.
 *
 * Pasting into an untitled model gives it the same default title the Activity
 * Form would, from the first pasted activity with a gene product (#302).
 */
export const buildPasteRegionOperations = (
  region: {
    activities: { root: TermNode }[]
    connections: {
      predicate: Entity
      sourceNodeUid: string
      targetNodeUid: string
      evidence: EvidenceForm[]
    }[]
  },
  modelId: string,
  userContext?: UserContext,
  options?: { includeEvidence?: boolean; currentModelTitle?: string }
): Operation[] => {
  const includeEvidence = options?.includeEvidence ?? false
  const operations: Operation[] = []
  const varIdsByNodeUid = new Map<string, string>()

  for (const entry of region.activities) {
    const root = includeEvidence ? entry.root : stripTreeEvidence(entry.root)
    operations.push(
      ...buildActivityGraphOperations(root, modelId, userContext, varIdsByNodeUid)
    )
  }

  for (const conn of region.connections) {
    const subject = varIdsByNodeUid.get(conn.sourceNodeUid)
    const object = varIdsByNodeUid.get(conn.targetNodeUid)
    if (!subject || !object) continue

    operations.push({
      entity: OperationEntity.EDGE,
      operation: OperationType.ADD,
      arguments: {
        subject,
        object,
        predicate: conn.predicate.id,
        'model-id': modelId,
      },
    })

    if (includeEvidence) {
      addEvidenceOperations(
        operations,
        subject,
        object,
        conn.predicate.id,
        conn.evidence,
        modelId,
        userContext
      )
    }
  }

  const titleOperation = defaultModelTitleOperation(
    region.activities.map(entry => entry.root),
    modelId,
    options?.currentModelTitle
  )
  if (titleOperation) operations.push(titleOperation)

  operations.push({
    entity: OperationEntity.MODEL,
    operation: OperationType.STORE,
    arguments: { 'model-id': modelId },
  })

  return operations
}

function addEvidenceOperations(
  operations: Operation[],
  subjectId: string,
  objectId: string,
  predicateId: string,
  evidences: EvidenceForm[],
  modelId: string,
  userContext?: UserContext
) {
  const validEvidences = evidences.filter(ev => ev.evidenceCode?.id)

  for (const evidence of validEvidences) {
    const evidenceVarId = uuidv4()

    operations.push({
      entity: OperationEntity.INDIVIDUAL,
      operation: OperationType.ADD,
      arguments: {
        expressions: [{ type: ExpressionType.CLASS, id: evidence.evidenceCode.id }],
        'model-id': modelId,
        'assign-to-variable': evidenceVarId,
      },
    })

    const annotationValues: { key: AnnotationKey; value: string }[] = []
    const reference = formatReference(evidence.reference ?? '')
    if (reference) {
      annotationValues.push({ key: AnnotationKey.SOURCE, value: reference })
    }
    const withFrom = formatWithFrom(evidence.withFrom ?? '')
    if (withFrom) {
      annotationValues.push({ key: AnnotationKey.WITH, value: withFrom })
    }
    if (userContext?.orcid) {
      annotationValues.push({ key: AnnotationKey.CONTRIBUTOR, value: userContext.orcid })
    }
    if (userContext?.groupUrl) {
      annotationValues.push({ key: AnnotationKey.PROVIDED_BY, value: userContext.groupUrl })
    }

    if (annotationValues.length > 0) {
      operations.push({
        entity: OperationEntity.INDIVIDUAL,
        operation: OperationType.ADD_ANNOTATION,
        arguments: {
          individual: evidenceVarId,
          values: annotationValues,
          'model-id': modelId,
        },
      })
    }

    operations.push({
      entity: OperationEntity.EDGE,
      operation: OperationType.ADD_ANNOTATION,
      arguments: {
        subject: subjectId,
        object: objectId,
        predicate: predicateId,
        values: [{ key: AnnotationKey.EVIDENCE, value: evidenceVarId }],
        'model-id': modelId,
      },
    })
  }
}

/**
 * Edit: diff old activity vs new form tree and emit minimal operations.
 *
 * Strategy:
 * 1. Nodes that exist in both old and new with same UID:
 *    - If term changed -> remove-type + add-type (in-place)
 *    - If term unchanged -> no-op for the node itself
 * 2. Edges that exist in old but not in new -> remove edge
 * 3. Edges that exist in new but not in old -> add edge
 * 4. Nodes in old but not in new -> remove individual
 * 5. Nodes in new but not in old (no UID match) -> add individual
 * 6. Evidence is always replaced (remove old evidence nodes, add new)
 *
 * Falls back to delete-all + recreate-all when the tree structure differs
 * significantly (different root type, etc.)
 */
export const buildEditActivityOperations = (
  root: TermNode,
  existingActivity: Activity,
  modelId: string,
  userContext?: UserContext
): Operation[] => {
  const formNodes = new Map<string, TermNode>()
  const formEdges: { sourceUid: string; targetUid: string; predicateId: string; evidence: EvidenceForm[] }[] = []

  function collectFormData(node: TermNode) {
    if (!node.term) return
    formNodes.set(node.uid, node)

    for (const rel of node.relations) {
      if (!rel.target.term) continue
      collectFormData(rel.target)
      formEdges.push({
        sourceUid: node.uid,
        targetUid: rel.target.uid,
        predicateId: rel.predicate.id,
        evidence: rel.evidence,
      })
    }
  }
  collectFormData(root)

  const oldNodeUids = new Set(existingActivity.nodes.map(n => n.uid))
  const hasServerUids = [...formNodes.keys()].some(uid => oldNodeUids.has(uid))

  if (!hasServerUids) {
    return buildFullReplaceOperations(root, existingActivity, modelId, userContext)
  }

  const operations: Operation[] = []
  const newNodeVarIds = new Map<string, string>()

  for (const [uid, formNode] of formNodes) {
    const oldNode = existingActivity.nodes.find(n => n.uid === uid)
    if (oldNode) {
      if (oldNode.id !== formNode.term!.id) {
        operations.push({
          entity: OperationEntity.INDIVIDUAL,
          operation: OperationType.REMOVE_TYPE,
          arguments: {
            individual: uid,
            expressions: [{ type: ExpressionType.CLASS, id: oldNode.id }],
            'model-id': modelId,
          },
        })

        const expression = formNode.isComplement
          ? { type: ExpressionType.COMPLEMENT, filler: { type: ExpressionType.CLASS, id: formNode.term!.id } }
          : { type: ExpressionType.CLASS, id: formNode.term!.id }

        operations.push({
          entity: OperationEntity.INDIVIDUAL,
          operation: OperationType.ADD_TYPE,
          arguments: {
            individual: uid,
            expressions: [expression],
            'model-id': modelId,
          },
        })
      }
      newNodeVarIds.set(uid, uid)
    } else {
      const varId = uuidv4()
      newNodeVarIds.set(uid, varId)

      const expression = formNode.isComplement
        ? { type: ExpressionType.COMPLEMENT, filler: { type: ExpressionType.CLASS, id: formNode.term!.id } }
        : { type: ExpressionType.CLASS, id: formNode.term!.id }

      operations.push({
        entity: OperationEntity.INDIVIDUAL,
        operation: OperationType.ADD,
        arguments: {
          expressions: [expression],
          'model-id': modelId,
          'assign-to-variable': varId,
        },
      })
    }
  }

  const newEdgeKeys = new Set(
    formEdges.map(e => `${e.sourceUid}|${e.targetUid}|${e.predicateId}`)
  )
  for (const edge of existingActivity.edges) {
    const key = `${edge.sourceId}|${edge.targetId}|${edge.id}`
    if (!newEdgeKeys.has(key)) {
      operations.push({
        entity: OperationEntity.EDGE,
        operation: OperationType.REMOVE,
        arguments: {
          subject: edge.sourceId,
          object: edge.targetId,
          predicate: edge.id,
          'model-id': modelId,
        },
      })
    }
  }

  const oldEdgeKeys = new Set(
    existingActivity.edges.map(e => `${e.sourceId}|${e.targetId}|${e.id}`)
  )
  for (const fe of formEdges) {
    const sourceVar = newNodeVarIds.get(fe.sourceUid)
    const targetVar = newNodeVarIds.get(fe.targetUid)
    if (!sourceVar || !targetVar) continue

    const key = `${fe.sourceUid}|${fe.targetUid}|${fe.predicateId}`
    if (!oldEdgeKeys.has(key)) {
      operations.push({
        entity: OperationEntity.EDGE,
        operation: OperationType.ADD,
        arguments: {
          subject: sourceVar,
          object: targetVar,
          predicate: fe.predicateId,
          'model-id': modelId,
        },
      })
    }

    const oldEdge = existingActivity.edges.find(
      e => e.sourceId === fe.sourceUid && e.targetId === fe.targetUid && e.id === fe.predicateId
    )
    if (oldEdge?.evidence) {
      for (const ev of oldEdge.evidence) {
        operations.push({
          entity: OperationEntity.INDIVIDUAL,
          operation: OperationType.REMOVE,
          arguments: { individual: ev.uid, 'model-id': modelId },
        })
      }
    }

    addEvidenceOperations(
      operations,
      sourceVar,
      targetVar,
      fe.predicateId,
      fe.evidence,
      modelId,
      userContext
    )
  }

  for (const oldNode of existingActivity.nodes) {
    if (!formNodes.has(oldNode.uid)) {
      operations.push({
        entity: OperationEntity.INDIVIDUAL,
        operation: OperationType.REMOVE,
        arguments: { individual: oldNode.uid, 'model-id': modelId },
      })
    }
  }

  operations.push({
    entity: OperationEntity.MODEL,
    operation: OperationType.STORE,
    arguments: { 'model-id': modelId },
  })

  return operations
}

const buildFullReplaceOperations = (
  root: TermNode,
  existingActivity: Activity,
  modelId: string,
  userContext?: UserContext
): Operation[] => {
  const operations: Operation[] = []

  for (const edge of existingActivity.edges) {
    operations.push({
      entity: OperationEntity.EDGE,
      operation: OperationType.REMOVE,
      arguments: {
        subject: edge.sourceId,
        object: edge.targetId,
        predicate: edge.id,
        'model-id': modelId,
      },
    })
  }

  for (const node of existingActivity.nodes) {
    operations.push({
      entity: OperationEntity.INDIVIDUAL,
      operation: OperationType.REMOVE,
      arguments: { individual: node.uid, 'model-id': modelId },
    })
  }

  // Recreate the graph only — no auto-title here; editing an existing activity
  // must not overwrite (or invent) the model title.
  operations.push(...buildActivityGraphOperations(root, modelId, userContext))

  operations.push({
    entity: OperationEntity.MODEL,
    operation: OperationType.STORE,
    arguments: { 'model-id': modelId },
  })

  return operations
}

/**
 * Queue the removals for one activity, without a trailing STORE — so several
 * activities can be deleted in a single batch.
 *
 * `seen` de-duplicates across activities: removing the same individual twice in
 * one batch would fail, and a node can turn up in more than one activity's
 * subgraph. Relations *between* deleted activities need no explicit removal —
 * they go with their individuals, which is what the single-activity delete has
 * always relied on.
 */
function addActivityRemovalOperations(
  operations: Operation[],
  activity: Activity,
  modelId: string,
  seen: { edges: Set<string>; nodes: Set<string> }
) {
  for (const edge of activity.edges) {
    const key = `${edge.sourceId}|${edge.id}|${edge.targetId}`
    if (seen.edges.has(key)) continue
    seen.edges.add(key)

    operations.push({
      entity: OperationEntity.EDGE,
      operation: OperationType.REMOVE,
      arguments: {
        subject: edge.sourceId,
        object: edge.targetId,
        predicate: edge.id,
        'model-id': modelId,
      },
    })
  }

  for (const node of activity.nodes) {
    if (seen.nodes.has(node.uid)) continue
    seen.nodes.add(node.uid)

    operations.push({
      entity: OperationEntity.INDIVIDUAL,
      operation: OperationType.REMOVE,
      arguments: { individual: node.uid, 'model-id': modelId },
    })
  }
}

const emptySeen = () => ({ edges: new Set<string>(), nodes: new Set<string>() })

/**
 * Delete an entire activity.
 */
export const buildDeleteActivityOperations = (
  activity: Activity,
  modelId: string
): Operation[] => {
  const operations: Operation[] = []

  addActivityRemovalOperations(operations, activity, modelId, emptySeen())

  operations.push({
    entity: OperationEntity.MODEL,
    operation: OperationType.STORE,
    arguments: { 'model-id': modelId },
  })

  return operations
}

/**
 * Delete several selected activities in ONE m3Batch call.
 *
 * Same removals as `buildDeleteActivityOperations` per activity, concatenated
 * with a single trailing STORE — so deleting a selection is one round trip
 * rather than N.
 */
export const buildDeleteRegionOperations = (
  activities: Activity[],
  modelId: string
): Operation[] => {
  const operations: Operation[] = []
  const seen = emptySeen()

  for (const activity of activities) {
    addActivityRemovalOperations(operations, activity, modelId, seen)
  }

  operations.push({
    entity: OperationEntity.MODEL,
    operation: OperationType.STORE,
    arguments: { 'model-id': modelId },
  })

  return operations
}

/**
 * Add a new child node with an edge to an existing parent node.
 */
export const buildAddNodeOperations = (
  parentUid: string,
  predicateId: string,
  typeId: string,
  modelId: string,
  userContext?: UserContext,
  details?: { termId?: string; evidences?: EvidenceForm[] }
): Operation[] => {
  const varId = uuidv4()
  const nodeTypeId = details?.termId || typeId
  const operations: Operation[] = [
    {
      entity: OperationEntity.INDIVIDUAL,
      operation: OperationType.ADD,
      arguments: {
        expressions: [{ type: ExpressionType.CLASS, id: nodeTypeId }],
        'model-id': modelId,
        'assign-to-variable': varId,
      },
    },
    {
      entity: OperationEntity.EDGE,
      operation: OperationType.ADD,
      arguments: {
        subject: parentUid,
        object: varId,
        predicate: predicateId,
        'model-id': modelId,
      },
    },
  ]

  if (userContext) {
    operations.push({
      entity: OperationEntity.INDIVIDUAL,
      operation: OperationType.ADD_ANNOTATION,
      arguments: {
        individual: varId,
        values: [
          { key: AnnotationKey.CONTRIBUTOR, value: userContext.orcid },
          { key: AnnotationKey.PROVIDED_BY, value: userContext.groupUrl },
        ],
        'model-id': modelId,
      },
    })
  }

  if (details?.evidences && details.evidences.length > 0) {
    addEvidenceOperations(
      operations,
      parentUid,
      varId,
      predicateId,
      details.evidences,
      modelId,
      userContext
    )
  }

  operations.push({
    entity: OperationEntity.MODEL,
    operation: OperationType.STORE,
    arguments: { 'model-id': modelId },
  })

  return operations
}

/**
 * Delete one or more nodes and all the given edges.
 *
 * Callers pass the full set of individuals to remove — for a nested annotation
 * that means the clicked node plus its descendant subtree, so deleting e.g. a
 * BP that is `part_of` another BP removes both individuals instead of leaving
 * the deeper one orphaned in the model.
 */
export const buildDeleteNodeOperations = (
  nodeUids: string[],
  edges: { sourceId: string; targetId: string; predicateId: string }[],
  modelId: string
): Operation[] => {
  const operations: Operation[] = []

  for (const edge of edges) {
    operations.push({
      entity: OperationEntity.EDGE,
      operation: OperationType.REMOVE,
      arguments: {
        subject: edge.sourceId,
        object: edge.targetId,
        predicate: edge.predicateId,
        'model-id': modelId,
      },
    })
  }

  for (const nodeUid of nodeUids) {
    operations.push({
      entity: OperationEntity.INDIVIDUAL,
      operation: OperationType.REMOVE,
      arguments: { individual: nodeUid, 'model-id': modelId },
    })
  }

  operations.push({
    entity: OperationEntity.MODEL,
    operation: OperationType.STORE,
    arguments: { 'model-id': modelId },
  })

  return operations
}

/**
 * Build operations to save model annotations (title, state, comments).
 */
export const buildSaveModelAnnotationsOperations = (
  modelId: string,
  current: { title?: string; state?: string; comments?: string[] },
  updated: { title: string; state: string; comments: string[] }
): Operation[] => {
  const operations: Operation[] = []

  if (current.title) {
    operations.push({
      entity: OperationEntity.MODEL,
      operation: OperationType.REMOVE_ANNOTATION,
      arguments: {
        'model-id': modelId,
        values: [{ key: AnnotationKey.TITLE, value: current.title }],
      },
    })
  }

  if (current.state) {
    operations.push({
      entity: OperationEntity.MODEL,
      operation: OperationType.REMOVE_ANNOTATION,
      arguments: {
        'model-id': modelId,
        values: [{ key: AnnotationKey.STATE, value: current.state }],
      },
    })
  }

  if (current.comments) {
    for (const comment of current.comments) {
      operations.push({
        entity: OperationEntity.MODEL,
        operation: OperationType.REMOVE_ANNOTATION,
        arguments: {
          'model-id': modelId,
          values: [{ key: AnnotationKey.COMMENT, value: comment }],
        },
      })
    }
  }

  operations.push({
    entity: OperationEntity.MODEL,
    operation: OperationType.ADD_ANNOTATION,
    arguments: {
      'model-id': modelId,
      values: [{ key: AnnotationKey.TITLE, value: updated.title }],
    },
  })

  operations.push({
    entity: OperationEntity.MODEL,
    operation: OperationType.ADD_ANNOTATION,
    arguments: {
      'model-id': modelId,
      values: [{ key: AnnotationKey.STATE, value: updated.state }],
    },
  })

  for (const comment of updated.comments) {
    operations.push({
      entity: OperationEntity.MODEL,
      operation: OperationType.ADD_ANNOTATION,
      arguments: {
        'model-id': modelId,
        values: [{ key: AnnotationKey.COMMENT, value: comment }],
      },
    })
  }

  operations.push({
    entity: OperationEntity.MODEL,
    operation: OperationType.STORE,
    arguments: { 'model-id': modelId },
  })

  return operations
}

/**
 * Save comments on a single statement (edge/fact). Remove-all then add-all so
 * the new set is exactly what ends up on the edge.
 */
export const buildSaveEdgeCommentsOperations = (
  edge: Edge,
  modelId: string,
  newComments: string[]
): Operation[] => {
  const operations: Operation[] = []

  for (const oldComment of edge.comments ?? []) {
    operations.push({
      entity: OperationEntity.EDGE,
      operation: OperationType.REMOVE_ANNOTATION,
      arguments: {
        subject: edge.sourceId,
        object: edge.targetId,
        predicate: edge.id,
        values: [{ key: AnnotationKey.COMMENT, value: oldComment }],
        'model-id': modelId,
      },
    })
  }

  for (const newComment of newComments) {
    operations.push({
      entity: OperationEntity.EDGE,
      operation: OperationType.ADD_ANNOTATION,
      arguments: {
        subject: edge.sourceId,
        object: edge.targetId,
        predicate: edge.id,
        values: [{ key: AnnotationKey.COMMENT, value: newComment }],
        'model-id': modelId,
      },
    })
  }

  operations.push({
    entity: OperationEntity.MODEL,
    operation: OperationType.STORE,
    arguments: { 'model-id': modelId },
  })

  return operations
}

/**
 * Save comments on a single individual (a GO term / input node, or an evidence
 * individual for reference comments — #231). Remove-all then add-all so the new
 * set is exactly what ends up on the individual.
 */
export const buildSaveIndividualCommentsOperations = (
  individualUid: string,
  modelId: string,
  oldComments: string[],
  newComments: string[]
): Operation[] => {
  const operations: Operation[] = []

  for (const oldComment of oldComments) {
    operations.push({
      entity: OperationEntity.INDIVIDUAL,
      operation: OperationType.REMOVE_ANNOTATION,
      arguments: {
        individual: individualUid,
        values: [{ key: AnnotationKey.COMMENT, value: oldComment }],
        'model-id': modelId,
      },
    })
  }

  for (const newComment of newComments) {
    operations.push({
      entity: OperationEntity.INDIVIDUAL,
      operation: OperationType.ADD_ANNOTATION,
      arguments: {
        individual: individualUid,
        values: [{ key: AnnotationKey.COMMENT, value: newComment }],
        'model-id': modelId,
      },
    })
  }

  operations.push({
    entity: OperationEntity.MODEL,
    operation: OperationType.STORE,
    arguments: { 'model-id': modelId },
  })

  return operations
}

/**
 * Add evidence to an existing edge (fact).
 */
export const buildAddEvidenceToEdgeOperations = (
  subjectUid: string,
  objectUid: string,
  predicateId: string,
  evidence: EvidenceForm,
  modelId: string,
  userContext?: UserContext
): Operation[] => {
  const operations: Operation[] = []

  addEvidenceOperations(
    operations,
    subjectUid,
    objectUid,
    predicateId,
    [evidence],
    modelId,
    userContext
  )

  operations.push({
    entity: OperationEntity.MODEL,
    operation: OperationType.STORE,
    arguments: { 'model-id': modelId },
  })

  return operations
}

/**
 * Remove a single evidence individual (server cascades annotation removal).
 */
export const buildRemoveEvidenceOperations = (
  evidenceUid: string,
  modelId: string
): Operation[] => [
    {
      entity: OperationEntity.INDIVIDUAL,
      operation: OperationType.REMOVE,
      arguments: { individual: evidenceUid, 'model-id': modelId },
    },
    {
      entity: OperationEntity.MODEL,
      operation: OperationType.STORE,
      arguments: { 'model-id': modelId },
    },
  ]

/**
 * Reconcile an edge's evidence against the edited set from the form: drop
 * originals the user removed, add new rows, and replace changed ones
 * (remove + re-add). Evidence rows are matched by uid.
 */
export const buildReconcileEdgeEvidenceOperations = (
  edge: { sourceId: string; targetId: string; id: string },
  original: Evidence[],
  submitted: EvidenceForm[],
  modelId: string,
  userContext?: UserContext
): Operation[] => {
  const origByUid = new Map(original.map(e => [e.uid, e]))
  const submittedUids = new Set(submitted.map(e => e.uid))
  const operations: Operation[] = []

  // Remove originals the user dropped from the form (deleted or cleared).
  for (const orig of original) {
    if (!submittedUids.has(orig.uid)) {
      operations.push(...buildRemoveEvidenceOperations(orig.uid, modelId))
    }
  }

  // Add new rows; for changed existing rows, replace (remove + re-add).
  for (const ev of submitted) {
    const orig = origByUid.get(ev.uid)
    const unchanged =
      orig &&
      orig.evidenceCode?.id === ev.evidenceCode?.id &&
      (orig.reference ?? '') === ev.reference &&
      (orig.with ?? '') === ev.withFrom
    if (unchanged) continue
    if (orig) operations.push(...buildRemoveEvidenceOperations(orig.uid, modelId))
    operations.push(
      ...buildAddEvidenceToEdgeOperations(
        edge.sourceId,
        edge.targetId,
        edge.id,
        ev,
        modelId,
        userContext
      )
    )
  }

  return operations
}

/**
 * Edit an existing activity node's annotation in place, in a single batch: swap
 * the node's ontology type (only when it changed) and reconcile the evidence on
 * its incoming edge. Powers the Search Annotations / edit flow on an existing
 * activity's MF (and other aspect) rows (#255), mirroring how the create form's
 * Search Annotations replaces a row's term + evidence.
 */
export const buildEditNodeAnnotationOperations = (
  node: { uid: string; id: string },
  edge: { sourceId: string; targetId: string; id: string },
  newTerm: Entity,
  originalEvidence: Evidence[],
  submittedEvidence: EvidenceForm[],
  modelId: string,
  userContext?: UserContext
): Operation[] => {
  const operations: Operation[] = []

  // Type swap in place (only when the term actually changed).
  if (newTerm.id !== node.id) {
    operations.push({
      entity: OperationEntity.INDIVIDUAL,
      operation: OperationType.REMOVE_TYPE,
      arguments: {
        individual: node.uid,
        expressions: [{ type: ExpressionType.CLASS, id: node.id }],
        'model-id': modelId,
      },
    })
    operations.push({
      entity: OperationEntity.INDIVIDUAL,
      operation: OperationType.ADD_TYPE,
      arguments: {
        individual: node.uid,
        expressions: [{ type: ExpressionType.CLASS, id: newTerm.id }],
        'model-id': modelId,
      },
    })
  }

  // Reconcile edge evidence: drop removed rows, re-add new/changed ones. Matches
  // buildReconcileEdgeEvidenceOperations semantics but STORE-free so the whole
  // edit persists in one trailing STORE.
  const origByUid = new Map(originalEvidence.map(e => [e.uid, e]))
  const submittedUids = new Set(submittedEvidence.map(e => e.uid))

  for (const orig of originalEvidence) {
    if (!submittedUids.has(orig.uid)) {
      operations.push({
        entity: OperationEntity.INDIVIDUAL,
        operation: OperationType.REMOVE,
        arguments: { individual: orig.uid, 'model-id': modelId },
      })
    }
  }

  const toAdd: EvidenceForm[] = []
  for (const ev of submittedEvidence) {
    const orig = origByUid.get(ev.uid)
    const unchanged =
      orig &&
      orig.evidenceCode?.id === ev.evidenceCode?.id &&
      (orig.reference ?? '') === ev.reference &&
      (orig.with ?? '') === ev.withFrom
    if (unchanged) continue
    if (orig) {
      operations.push({
        entity: OperationEntity.INDIVIDUAL,
        operation: OperationType.REMOVE,
        arguments: { individual: orig.uid, 'model-id': modelId },
      })
    }
    toAdd.push(ev)
  }

  addEvidenceOperations(operations, edge.sourceId, edge.targetId, edge.id, toAdd, modelId, userContext)

  operations.push({
    entity: OperationEntity.MODEL,
    operation: OperationType.STORE,
    arguments: { 'model-id': modelId },
  })

  return operations
}

/**
 * Edit an individual's ontology type in place (remove old type, add new).
 */
export const buildEditIndividualTypeOperations = (
  individualUid: string,
  oldTypeId: string,
  newTypeId: string,
  modelId: string
): Operation[] => [
    {
      entity: OperationEntity.INDIVIDUAL,
      operation: OperationType.REMOVE_TYPE,
      arguments: {
        individual: individualUid,
        expressions: [{ type: ExpressionType.CLASS, id: oldTypeId }],
        'model-id': modelId,
      },
    },
    {
      entity: OperationEntity.INDIVIDUAL,
      operation: OperationType.ADD_TYPE,
      arguments: {
        individual: individualUid,
        expressions: [{ type: ExpressionType.CLASS, id: newTypeId }],
        'model-id': modelId,
      },
    },
    {
      entity: OperationEntity.MODEL,
      operation: OperationType.STORE,
      arguments: { 'model-id': modelId },
    },
  ]

/**
 * Edit an annotation on an evidence individual (source or with).
 */
export const buildEditEvidenceAnnotationOperations = (
  evidenceUid: string,
  key: AnnotationKey.SOURCE | AnnotationKey.WITH,
  oldValue: string,
  newValue: string,
  modelId: string,
  userContext?: UserContext
): Operation[] => {
  const operations: Operation[] = [
    {
      entity: OperationEntity.INDIVIDUAL,
      operation: OperationType.REMOVE_ANNOTATION,
      arguments: {
        individual: evidenceUid,
        values: [{ key, value: oldValue }],
        'model-id': modelId,
      },
    },
    {
      entity: OperationEntity.INDIVIDUAL,
      operation: OperationType.ADD_ANNOTATION,
      arguments: {
        individual: evidenceUid,
        values: [
          {
            key,
            value: key === AnnotationKey.WITH ? formatWithFrom(newValue) : formatReference(newValue),
          },
        ],
        'model-id': modelId,
      },
    },
  ]

  if (userContext) {
    operations.push({
      entity: OperationEntity.INDIVIDUAL,
      operation: OperationType.REMOVE_ANNOTATION,
      arguments: {
        individual: evidenceUid,
        values: [{ key: AnnotationKey.CONTRIBUTOR, value: userContext.orcid }],
        'model-id': modelId,
      },
    })
    operations.push({
      entity: OperationEntity.INDIVIDUAL,
      operation: OperationType.ADD_ANNOTATION,
      arguments: {
        individual: evidenceUid,
        values: [
          { key: AnnotationKey.CONTRIBUTOR, value: userContext.orcid },
          { key: AnnotationKey.PROVIDED_BY, value: userContext.groupUrl },
        ],
        'model-id': modelId,
      },
    })
  }

  operations.push({
    entity: OperationEntity.MODEL,
    operation: OperationType.STORE,
    arguments: { 'model-id': modelId },
  })

  return operations
}

/**
 * Clear an annotation field (source or with) from an evidence individual
 * without adding a replacement value.
 */
export const buildClearEvidenceAnnotationOperations = (
  evidenceUid: string,
  key: AnnotationKey.SOURCE | AnnotationKey.WITH,
  oldValue: string,
  modelId: string,
  userContext?: UserContext
): Operation[] => {
  if (!oldValue) return []

  const operations: Operation[] = [
    {
      entity: OperationEntity.INDIVIDUAL,
      operation: OperationType.REMOVE_ANNOTATION,
      arguments: {
        individual: evidenceUid,
        values: [{ key, value: oldValue }],
        'model-id': modelId,
      },
    },
  ]

  if (userContext) {
    operations.push({
      entity: OperationEntity.INDIVIDUAL,
      operation: OperationType.REMOVE_ANNOTATION,
      arguments: {
        individual: evidenceUid,
        values: [{ key: AnnotationKey.CONTRIBUTOR, value: userContext.orcid }],
        'model-id': modelId,
      },
    })
    operations.push({
      entity: OperationEntity.INDIVIDUAL,
      operation: OperationType.ADD_ANNOTATION,
      arguments: {
        individual: evidenceUid,
        values: [
          { key: AnnotationKey.CONTRIBUTOR, value: userContext.orcid },
          { key: AnnotationKey.PROVIDED_BY, value: userContext.groupUrl },
        ],
        'model-id': modelId,
      },
    })
  }

  operations.push({
    entity: OperationEntity.MODEL,
    operation: OperationType.STORE,
    arguments: { 'model-id': modelId },
  })

  return operations
}
