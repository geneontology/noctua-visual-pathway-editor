import { describe, it, expect } from 'vitest'
import {
  extractActivities,
  extractEvidence,
  transformGraphData,
} from '@/features/gocam/services/graphServices'
import { RootTypes } from '@/features/gocam/models/cam'
import type { Edge, GraphNode } from '@/features/gocam/models/cam'
import { Relations } from '@/@noctua.core/models/relations'
import { buildNode } from '@tests/fixtures/builders'
import { smallBaselineModel } from '@tests/fixtures/models'

// Minimal edge factory — extractActivities only reads id/sourceId/targetId/source/target.
const edge = (id: string, source: GraphNode, target: GraphNode): Edge => ({
  uid: `edge_${source.uid}_${id}_${target.uid}`,
  id,
  label: id,
  sourceId: source.uid,
  targetId: target.uid,
  source,
  target,
  contributors: [],
  groups: [],
  evidence: [],
})

describe('extractActivities — protein-containing complex components', () => {
  // A complex (GO:0032991) is a GO descendant of cellular component (GO:0005575),
  // so Minerva tags it with BOTH root types. This regression test pins that the
  // complex resolves to the complex shape — which allows its component relations — rather than
  // to CC, which would filter the gene-product parts out of the activity.
  const mf = buildNode('GO:0003674', 'molecular_function', [RootTypes.MOLECULAR_FUNCTION])
  const complex = buildNode('GO:0017071', 'complex', [
    RootTypes.CELLULAR_COMPONENT,
    RootTypes.PROTEIN_CONTAINING_COMPLEX,
  ])
  const gp1 = buildNode('UniProtKB:Q16281', 'GP1', [
    RootTypes.MOLECULAR_ENTITY,
    RootTypes.CHEMICAL_ENTITY,
  ])
  const gp2 = buildNode('UniProtKB:Q9NQW8', 'GP2', [
    RootTypes.MOLECULAR_ENTITY,
    RootTypes.CHEMICAL_ENTITY,
  ])

  const nodes = [mf, complex, gp1, gp2]
  const edges = [
    edge(Relations.ENABLED_BY, mf, complex),
    edge(Relations.HAS_ACTIVE_COMPONENT, complex, gp1),
    edge(Relations.HAS_ACCESSORY_COMPONENT, complex, gp2),
  ]

  it('collects the gene-product parts into the activity', () => {
    const [activity] = extractActivities(nodes, edges)

    expect(activity).toBeTruthy()
    expect(activity.enabledBy?.uid).toBe(complex.uid)

    const partUids = activity.nodes.map(n => n.uid)
    expect(partUids).toContain(gp1.uid)
    expect(partUids).toContain(gp2.uid)
  })

  it('keeps both component edges in the activity', () => {
    const [activity] = extractActivities(nodes, edges)
    const componentEdges = activity.edges.filter(
      e =>
        e.id === Relations.HAS_ACTIVE_COMPONENT || e.id === Relations.HAS_ACCESSORY_COMPONENT
    )

    expect(componentEdges).toHaveLength(2)
    expect(componentEdges.every(e => e.sourceId === complex.uid)).toBe(true)
    expect(componentEdges.map(e => e.targetId).sort()).toEqual([gp1.uid, gp2.uid].sort())
  })
})

describe('comment parsing (#231)', () => {
  it('parses comment annotations on an individual into node.comments', () => {
    const model = transformGraphData({
      id: 'gomodel:1',
      individuals: [
        {
          id: 'ind-1',
          type: [{ id: 'GO:0003674', label: 'molecular_function' }],
          'root-type': [{ id: 'GO:0003674' }],
          annotations: [
            { key: 'comment', value: 'General: note one' },
            { key: 'comment', value: 'GO term pending: note two' },
          ],
        },
      ],
      facts: [],
    })

    const node = model.nodes.find(n => n.uid === 'ind-1')
    expect(node?.comments).toEqual(['General: note one', 'GO term pending: note two'])
  })

  it('defaults node.comments to an empty array when there are none', () => {
    const model = transformGraphData({
      id: 'gomodel:1',
      individuals: [
        {
          id: 'ind-2',
          type: [{ id: 'GO:0003674', label: 'molecular_function' }],
          'root-type': [{ id: 'GO:0003674' }],
          annotations: [],
        },
      ],
      facts: [],
    })

    expect(model.nodes.find(n => n.uid === 'ind-2')?.comments).toEqual([])
  })

  it('copies evidence-individual comments onto the extracted Evidence', () => {
    const evNode: GraphNode = {
      ...buildNode('ECO:0000314', 'IDA'),
      uid: 'ev-1',
      sources: ['PMID:1'],
      comments: ['Figure/Table: see figure 2'],
    }
    const ev = extractEvidence('ev-1', [evNode])
    expect(ev?.comments).toEqual(['Figure/Table: see figure 2'])
  })
})

describe('smallBaseline fixture — complex `has part` is left out of the activity', () => {
  // smallBaseline: MF enabled_by complex (GO:0017071) has_part two gene products.
  // `has part` is no longer a complex relation (#311), so those edges and parts
  // stay out of the activity and count as validation errors instead.
  const complexActivity = smallBaselineModel.activities.find(a =>
    a.enabledBy?.rootTypes.includes(RootTypes.PROTEIN_CONTAINING_COMPLEX)
  )

  it('produces an activity enabled by a protein-containing complex', () => {
    expect(complexActivity).toBeTruthy()
    // The complex carries both CC and complex root types in the source data.
    expect(complexActivity!.enabledBy!.rootTypes).toEqual(
      expect.arrayContaining([RootTypes.CELLULAR_COMPONENT, RootTypes.PROTEIN_CONTAINING_COMPLEX])
    )
  })

  it('leaves the `has part` edges and their gene-product part nodes out of the activity', () => {
    const modelHasPartEdges = smallBaselineModel.edges.filter(
      e => e.id === Relations.HAS_PART && e.sourceId === complexActivity!.enabledBy!.uid
    )
    expect(modelHasPartEdges.length).toBeGreaterThanOrEqual(2)

    expect(complexActivity!.edges.some(e => e.id === Relations.HAS_PART)).toBe(false)
    const nodeUids = new Set(complexActivity!.nodes.map(n => n.uid))
    for (const e of modelHasPartEdges) {
      expect(nodeUids.has(e.targetId)).toBe(false)
    }
  })
})
