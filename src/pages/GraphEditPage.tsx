import {
  ArrowDownIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  ArrowUpIcon,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'

import {
  Dialog,
  Notice,
  SelectField,
  TextareaField,
  TextField,
} from '@/components/ui/primitives'
import { useTr } from '@/lib/i18n/copy'
import { AdminApiError } from '@/lib/api/auth'
import {
  GRAPH_COLOR_ROLES,
  GRAPH_NODE_TYPES,
  GRAPH_RELATED_FAMILIES,
  GRAPH_RELATION_TYPES,
  type GraphEdge,
  type GraphGroup,
  type GraphNode,
} from '@/lib/api/graph'
import {
  useActivateGraphVersion,
  useGraphDetail,
  useGraphValidation,
  useSaveGraphPayload,
} from '@/lib/api/hooks/useGraph'
import { EmptyState, LoadingState } from '@/components/ui/states'
import { LinkIcon } from 'lucide-react'

/** Preset options plus the stored value when it is outside the presets, so
 * an older node type (e.g. `domain`) stays selected instead of rewritten. */
function optionsWith(values: readonly string[], current: string) {
  const list =
    current && !values.includes(current) ? [current, ...values] : values
  return list.map((value) => ({ value, label: value }))
}

/** Per-version graph editor (ADMIN-210 / PU-12-graph).
 * Complete graph version editing with:
 * 1. Accessible node table & keyboard positioning controls (alternative to drag-and-drop).
 * 2. Record relation validation & management for every node.
 * 3. Directional edge & group editing with server-side validator integration.
 * 4. Hierarchical Home graph: typed nodes and a one-step "Add child" that
 *    creates the child plus its `includes` edge (parent -> child). The public
 *    renderer derives rings by depth from the identity node. */
export function GraphEditPage() {
  const tr = useTr()
  const params = useParams()
  const versionId = Number(params.versionId)
  const detail = useGraphDetail(versionId)
  const save = useSaveGraphPayload(versionId)
  const activate = useActivateGraphVersion()

  const [draft, setDraft] = useState<{
    nodes: GraphNode[]
    edges: GraphEdge[]
    groups: GraphGroup[]
  } | null>(null)
  // The draft object last accepted by the server; anything newer is unsaved.
  const [savedDraft, setSavedDraft] = useState<typeof draft>(null)
  const dirty = draft !== null && draft !== savedDraft
  const [validationRun, setValidationRun] = useState(false)
  useEffect(() => {
    if (!dirty) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  // New edge form state
  const [newEdgeSource, setNewEdgeSource] = useState('')
  const [newEdgeTarget, setNewEdgeTarget] = useState('')
  const [newEdgeRelation, setNewEdgeRelation] = useState<string>('includes')

  // New node form state
  const [newNodeId, setNewNodeId] = useState('')
  const [newNodeLabel, setNewNodeLabel] = useState('')
  const [newNodeAccessibleLabel, setNewNodeAccessibleLabel] = useState('')
  const [newNodeType, setNewNodeType] = useState<string>('field')
  const [newNodeColorRole, setNewNodeColorRole] = useState<string>('brand')
  const [newNodeSummary, setNewNodeSummary] = useState('')

  // Add-child dialog state (parent id while open)
  const [childParent, setChildParent] = useState<string | null>(null)
  const [childId, setChildId] = useState('')
  const [childLabel, setChildLabel] = useState('')
  const [childType, setChildType] = useState<string>('project')
  const [childColorRole, setChildColorRole] = useState<string>('brand')
  const [childError, setChildError] = useState<string | null>(null)

  // New related record state
  const [selectedNodeForRecord, setSelectedNodeForRecord] = useState('')
  const [relatedFamily, setRelatedFamily] = useState<string>('project')
  const [relatedRecordId, setRelatedRecordId] = useState('')

  const validation = useGraphValidation(versionId)
  const data = detail.data
  const current = draft ?? {
    nodes: (data?.nodes as GraphNode[] | undefined) ?? [],
    edges: (data?.edges as GraphEdge[] | undefined) ?? [],
    groups: (data?.groups as GraphGroup[] | undefined) ?? [],
  }

  function updateNode(index: number, patch: Partial<GraphNode>) {
    setDraft({
      ...current,
      nodes: current.nodes.map((node, at) =>
        at === index ? { ...node, ...patch } : node,
      ),
    })
    setMessage(null)
  }

  function updateNodePosition(index: number, x: number, y: number, z?: number) {
    const node = current.nodes[index]
    if (!node) return
    const pos = { ...(node.position ?? { x: 0, y: 0 }), x, y }
    if (z !== undefined) pos.z = z
    updateNode(index, { position: pos })
  }

  function nudgeNode(index: number, deltaX: number, deltaY: number) {
    const node = current.nodes[index]
    if (!node) return
    const currentPos = node.position ?? { x: 0, y: 0 }
    updateNodePosition(index, currentPos.x + deltaX, currentPos.y + deltaY)
  }

  function removeNode(index: number) {
    const node = current.nodes[index]
    if (!node) return
    const nodeId = node.id
    setDraft({
      ...current,
      nodes: current.nodes.filter((_, at) => at !== index),
      edges: current.edges.filter(
        (edge) => edge.source !== nodeId && edge.target !== nodeId,
      ),
    })
    setMessage(null)
  }

  function handleAddNode(e: React.FormEvent) {
    e.preventDefault()
    const id = newNodeId.trim()
    const label = newNodeLabel.trim()
    const accessibleLabel = newNodeAccessibleLabel.trim() || label
    const summary = newNodeSummary.trim()

    if (!id) {
      setError(tr('Node ID is required.'))
      return
    }
    if (current.nodes.some((n) => n.id === id)) {
      setError(`Node with ID "${id}" already exists.`)
      return
    }

    setDraft({
      ...current,
      nodes: [
        ...current.nodes,
        {
          id,
          label: label || id,
          accessibleLabel: accessibleLabel || `${id} node`,
          type: newNodeType,
          colorRole: newNodeColorRole,
          iconRole: 'orbit',
          weight: 1,
          position: { x: 250, y: 250 },
          relatedRecords: [],
          ...(summary ? { summary } : {}),
        },
      ],
    })
    setNewNodeId('')
    setNewNodeLabel('')
    setNewNodeAccessibleLabel('')
    setNewNodeSummary('')
    setError(null)
    setMessage(null)
  }

  function openAddChild(parent: GraphNode) {
    setChildParent(parent.id)
    setChildId('')
    setChildLabel('')
    setChildType('project')
    setChildColorRole(String(parent.colorRole ?? 'brand'))
    setChildError(null)
  }

  /** One step: the child node plus its `includes` edge parent -> child. */
  function handleAddChild(e: React.FormEvent) {
    e.preventDefault()
    const parent = current.nodes.find((node) => node.id === childParent)
    if (!parent) return
    const id = childId.trim()
    const label = childLabel.trim()
    if (!id || !label) {
      setChildError(tr('Child ID and label are required.'))
      return
    }
    if (current.nodes.some((node) => node.id === id)) {
      setChildError(`Node with ID "${id}" already exists.`)
      return
    }
    // Positions are required by the validator but ignored by the Home
    // renderer; fan siblings out under the parent so the table stays legible.
    const siblings = current.edges.filter(
      (edge) => edge.source === parent.id && edge.relationType === 'includes',
    ).length
    const origin = parent.position ?? { x: 250, y: 250 }
    setDraft({
      ...current,
      nodes: [
        ...current.nodes,
        {
          id,
          label,
          accessibleLabel: label,
          type: childType,
          colorRole: childColorRole,
          iconRole: 'orbit',
          weight: 1,
          position: { x: origin.x + siblings * 80, y: origin.y + 120 },
          relatedRecords: [],
        },
      ],
      edges: [
        ...current.edges,
        {
          id: `${parent.id}->${id}:includes`,
          source: parent.id,
          target: id,
          relationType: 'includes',
          directed: true,
          weight: 1,
        },
      ],
    })
    setChildParent(null)
    setChildError(null)
    setMessage(null)
  }

  function addReverseEdge(edge: GraphEdge) {
    const reversed: GraphEdge = {
      ...edge,
      id: `${String(edge.target)}->${String(edge.source)}:${String(edge.relationType ?? 'relates')}`,
      source: edge.target,
      target: edge.source,
      relationType: edge.relationType ?? 'relates',
      directed: true,
      weight: edge.weight ?? 1,
    }
    setDraft({ ...current, edges: [...current.edges, reversed] })
    setMessage(null)
  }

  function removeEdge(index: number) {
    setDraft({
      ...current,
      edges: current.edges.filter((_, at) => at !== index),
    })
    setMessage(null)
  }

  function handleAddEdge(e: React.FormEvent) {
    e.preventDefault()
    const source = newEdgeSource.trim()
    const target = newEdgeTarget.trim()
    if (!source || !target) {
      setError(tr('Source and target node IDs are required.'))
      return
    }
    if (source === target) {
      setError(tr('Self-edges (source == target) are not allowed.'))
      return
    }

    const edgeId = `${source}->${target}:${newEdgeRelation}`
    if (
      current.edges.some(
        (e) =>
          e.source === source &&
          e.target === target &&
          e.relationType === newEdgeRelation,
      )
    ) {
      setError(tr('An identical edge already exists.'))
      return
    }

    setDraft({
      ...current,
      edges: [
        ...current.edges,
        {
          id: edgeId,
          source,
          target,
          relationType: newEdgeRelation,
          directed: true,
          weight: 1,
        },
      ],
    })
    setNewEdgeSource('')
    setNewEdgeTarget('')
    setError(null)
    setMessage(null)
  }

  function addRelatedRecord(nodeId: string, family: string, recordId: string) {
    if (!family || !recordId.trim()) {
      setError(tr('Family and record ID are required.'))
      return
    }
    const nodeIndex = current.nodes.findIndex((n) => n.id === nodeId)
    if (nodeIndex === -1) return

    const node = current.nodes[nodeIndex]
    const existingRelated = node.relatedRecords ?? []
    if (
      existingRelated.some(
        (r) => r.family === family && r.id === recordId.trim(),
      )
    ) {
      setError(tr('This record relation is already attached to this node.'))
      return
    }

    const updatedNode = {
      ...node,
      relatedRecords: [...existingRelated, { family, id: recordId.trim() }],
    }

    updateNode(nodeIndex, updatedNode)
    setRelatedRecordId('')
    setError(null)
    setMessage(null)
  }

  function removeRelatedRecord(nodeId: string, recordIndex: number) {
    const nodeIndex = current.nodes.findIndex((n) => n.id === nodeId)
    if (nodeIndex === -1) return
    const node = current.nodes[nodeIndex]
    const updated = (node.relatedRecords ?? []).filter(
      (_, at) => at !== recordIndex,
    )
    updateNode(nodeIndex, { relatedRecords: updated })
  }

  async function handleSave() {
    if (!data) return
    setError(null)
    setMessage(null)
    try {
      await save.mutateAsync({
        payload: {
          nodes: current.nodes,
          edges: current.edges,
          groups: current.groups,
        },
        ifMatch: data.updatedAt,
      })
      setSavedDraft(draft)
      setMessage(tr('Payload saved.'))
    } catch (caught) {
      if (caught instanceof AdminApiError && caught.kind === 'conflict') {
        setError(tr('This version changed or is immutable. Reload latest.'))
        return
      }
      setError(
        caught instanceof AdminApiError
          ? caught.message
          : tr('Save failed. Try again.'),
      )
    }
  }

  async function handleActivate() {
    setError(null)
    try {
      await activate.mutateAsync(versionId)
      setMessage(tr('Version activated.'))
    } catch (caught) {
      setError(
        caught instanceof AdminApiError
          ? caught.message
          : tr('Activate failed. Try again.'),
      )
    }
  }

  const activeNodeForRelated =
    selectedNodeForRecord || (current.nodes[0]?.id ?? '')

  return (
    <main className="page">
      <p>
        <Link to="/graph">← Graph versions</Link>
      </p>
      <h1>
        Graph version #{versionId} {data ? `· ${data.status}` : ''}
      </h1>

      {message ? <p role="status">{message}</p> : null}
      {error ? (
        <Notice tone="error" title={tr('Action failed')}>
          {error}{' '}
          <button
            type="button"
            className="admin-button admin-button--secondary"
            onClick={() => {
              setError(null)
              setDraft(null)
              void detail.refetch()
            }}
          >
            {tr('Reload latest')}
          </button>
        </Notice>
      ) : null}
      {detail.isPending ? (
        <LoadingState label="Loading version…" variant="cards" />
      ) : null}
      {detail.error ? (
        <Notice tone="error" title={tr('Version unavailable')}>
          The backend did not answer.{' '}
          <button
            type="button"
            className="admin-button admin-button--secondary"
            onClick={() => void detail.refetch()}
          >
            {tr('Retry')}
          </button>
        </Notice>
      ) : null}

      {data ? (
        <>
          {data.status !== 'draft' ? (
            <Notice tone="warning" title={tr('Read-only version')}>
              Only draft versions are editable; the backend rejects payload
              changes to this version.
            </Notice>
          ) : null}

          {/* Every editor control below is inert unless this version is a draft. */}
          <fieldset
            disabled={data.status !== 'draft'}
            className="m-0 min-w-0 border-0 p-0"
          >
            {/* Accessible Node Table & Keyboard Positioning (Drag Alternative) */}
            <section aria-labelledby="nodes-table-title" className="mt-6">
              <h2 id="nodes-table-title">
                {tr('Node table & keyboard positioning')}
              </h2>
              <p className="muted">
                {tr(
                  'Fully accessible tabular editor for node attributes and 2D/3D positioning. Adjust coordinates directly via number inputs or keyboard nudge buttons without mouse dragging.',
                )}
              </p>

              <div
                className="admin-table-scroll"
                tabIndex={0}
                role="region"
                aria-label="Nodes list"
              >
                <table className="admin-table">
                  <caption className="admin-table__caption">
                    Graph nodes
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">{tr('ID / Type')}</th>
                      <th scope="col">{tr('Labels')}</th>
                      <th scope="col">{tr('Coordinates (X, Y)')}</th>
                      <th scope="col">{tr('Keyboard nudge')}</th>
                      <th scope="col">{tr('Weight')}</th>
                      <th scope="col">{tr('Actions')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {current.nodes.map((node, index) => {
                      const nodeId = String(node.id)
                      const posX = Number(node.position?.x ?? 0)
                      const posY = Number(node.position?.y ?? 0)
                      return (
                        <tr key={nodeId}>
                          <td>
                            <strong>{nodeId}</strong>
                            <SelectField
                              id={`node-type-${nodeId}`}
                              label={`Type (${nodeId})`}
                              value={String(node.type ?? '')}
                              onChange={(value) =>
                                updateNode(index, { type: value })
                              }
                              options={optionsWith(
                                GRAPH_NODE_TYPES,
                                String(node.type ?? ''),
                              )}
                            />
                            <SelectField
                              id={`node-color-${nodeId}`}
                              label={`Color role (${nodeId})`}
                              value={String(node.colorRole ?? '')}
                              onChange={(value) =>
                                updateNode(index, { colorRole: value })
                              }
                              options={optionsWith(
                                GRAPH_COLOR_ROLES,
                                String(node.colorRole ?? ''),
                              )}
                            />
                          </td>
                          <td>
                            <TextField
                              id={`node-label-${nodeId}`}
                              label={`Label (${nodeId})`}
                              value={String(node.label ?? '')}
                              onChange={(value) =>
                                updateNode(index, { label: value })
                              }
                            />
                            <TextField
                              id={`node-access-${nodeId}`}
                              label={`Accessible label (${nodeId})`}
                              value={String(node.accessibleLabel ?? '')}
                              onChange={(value) =>
                                updateNode(index, { accessibleLabel: value })
                              }
                            />
                            <TextareaField
                              id={`node-summary-${nodeId}`}
                              label={`Summary (${nodeId})`}
                              rows={2}
                              value={String(node.summary ?? '')}
                              onChange={(value) =>
                                updateNode(index, { summary: value })
                              }
                            />
                          </td>
                          <td>
                            <TextField
                              id={`node-pos-x-${nodeId}`}
                              label={`X (${nodeId})`}
                              type="number"
                              value={String(posX)}
                              onChange={(value) =>
                                updateNodePosition(index, Number(value), posY)
                              }
                            />
                            <TextField
                              id={`node-pos-y-${nodeId}`}
                              label={`Y (${nodeId})`}
                              type="number"
                              value={String(posY)}
                              onChange={(value) =>
                                updateNodePosition(index, posX, Number(value))
                              }
                            />
                          </td>
                          <td>
                            <div className="grid grid-cols-2 gap-2" dir="ltr">
                              <button
                                type="button"
                                className="admin-button admin-button--secondary"
                                aria-label={tr('Nudge {id} left', {
                                  id: nodeId,
                                })}
                                onClick={() => nudgeNode(index, -10, 0)}
                              >
                                <ArrowLeftIcon
                                  className="size-4"
                                  aria-hidden="true"
                                />
                              </button>
                              <button
                                type="button"
                                className="admin-button admin-button--secondary"
                                aria-label={tr('Nudge {id} right', {
                                  id: nodeId,
                                })}
                                onClick={() => nudgeNode(index, 10, 0)}
                              >
                                <ArrowRightIcon
                                  className="size-4"
                                  aria-hidden="true"
                                />
                              </button>
                              <button
                                type="button"
                                className="admin-button admin-button--secondary"
                                aria-label={tr('Nudge {id} up', { id: nodeId })}
                                onClick={() => nudgeNode(index, 0, -10)}
                              >
                                <ArrowUpIcon
                                  className="size-4"
                                  aria-hidden="true"
                                />
                              </button>
                              <button
                                type="button"
                                className="admin-button admin-button--secondary"
                                aria-label={tr('Nudge {id} down', {
                                  id: nodeId,
                                })}
                                onClick={() => nudgeNode(index, 0, 10)}
                              >
                                <ArrowDownIcon
                                  className="size-4"
                                  aria-hidden="true"
                                />
                              </button>
                            </div>
                          </td>
                          <td>
                            <TextField
                              id={`node-weight-${nodeId}`}
                              label={`Weight (${nodeId})`}
                              type="number"
                              value={String(node.weight ?? 1)}
                              onChange={(value) =>
                                updateNode(index, { weight: Number(value) })
                              }
                            />
                          </td>
                          <td>
                            <div className="admin-actions admin-actions--tight flex-col items-stretch">
                              <button
                                type="button"
                                className="admin-button admin-button--secondary"
                                aria-label={`Add child to ${nodeId}`}
                                onClick={() => openAddChild(node)}
                              >
                                {tr('Add child')}
                              </button>
                              <button
                                type="button"
                                className="admin-button admin-button--secondary"
                                aria-label={`Remove node ${nodeId}`}
                                onClick={() => removeNode(index)}
                              >
                                {tr('Remove')}
                              </button>
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              {/* Add Node Form */}
              <form onSubmit={handleAddNode} className="admin-filter-bar">
                <TextField
                  id="new-node-id"
                  label={tr('New Node ID')}
                  value={newNodeId}
                  onChange={setNewNodeId}
                />
                <TextField
                  id="new-node-label"
                  label={tr('Node Label')}
                  value={newNodeLabel}
                  onChange={setNewNodeLabel}
                />
                <TextField
                  id="new-node-access"
                  label="Accessible Label"
                  value={newNodeAccessibleLabel}
                  onChange={setNewNodeAccessibleLabel}
                />
                <SelectField
                  id="new-node-type"
                  label="Node type"
                  value={newNodeType}
                  onChange={setNewNodeType}
                  options={optionsWith(GRAPH_NODE_TYPES, newNodeType)}
                />
                <SelectField
                  id="new-node-color"
                  label="Node color role"
                  value={newNodeColorRole}
                  onChange={setNewNodeColorRole}
                  options={optionsWith(GRAPH_COLOR_ROLES, newNodeColorRole)}
                />
                <TextareaField
                  id="new-node-summary"
                  label="Node summary"
                  rows={2}
                  value={newNodeSummary}
                  onChange={setNewNodeSummary}
                />
                <button
                  type="submit"
                  className="admin-button admin-button--secondary"
                >
                  {tr('Add node')}
                </button>
              </form>
            </section>

            <Dialog
              title={tr('Add a child under {id}', { id: childParent ?? '' })}
              open={childParent !== null}
              onClose={() => setChildParent(null)}
            >
              <form noValidate onSubmit={handleAddChild}>
                <p className="muted admin-small">
                  Creates the node and an <code>includes</code> edge from{' '}
                  <strong>{childParent}</strong> to it.
                </p>
                {childError ? (
                  <p role="alert" className="form-error mb-3">
                    {childError}
                  </p>
                ) : null}
                <TextField
                  id="child-node-id"
                  label={tr('Child ID')}
                  value={childId}
                  onChange={setChildId}
                />
                <TextField
                  id="child-node-label"
                  label={tr('Child label')}
                  value={childLabel}
                  onChange={setChildLabel}
                />
                <SelectField
                  id="child-node-type"
                  label="Child type"
                  value={childType}
                  onChange={setChildType}
                  options={optionsWith(GRAPH_NODE_TYPES, childType)}
                />
                <SelectField
                  id="child-node-color"
                  label="Child color role"
                  value={childColorRole}
                  onChange={setChildColorRole}
                  options={optionsWith(GRAPH_COLOR_ROLES, childColorRole)}
                />
                <button type="submit" className="admin-button">
                  {tr('Create child')}
                </button>
              </form>
            </Dialog>

            {/* Record Relation Validation & Management */}
            <section aria-labelledby="related-title" className="admin-section">
              <h2 id="related-title">{tr('Related records')}</h2>
              <p className="muted">
                {tr(
                  'Map graph nodes to published domain records (projects, publications, research topics, etc.). The validator ensures each referenced record exists and is publicly accessible.',
                )}
              </p>

              <div
                className="admin-table-scroll"
                tabIndex={0}
                role="region"
                aria-label="Related records list"
              >
                <table className="admin-table">
                  <caption className="admin-table__caption">
                    Node related records
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">Node</th>
                      <th scope="col">Target family</th>
                      <th scope="col">Record ID / slug</th>
                      <th scope="col">{tr('Actions')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {current.nodes.flatMap((node) =>
                      (node.relatedRecords ?? []).map((rel, rIdx) => (
                        <tr key={`${node.id}-${rel.family}-${rel.id}-${rIdx}`}>
                          <td>
                            <strong>{node.id}</strong>
                          </td>
                          <td>
                            <code>{rel.family}</code>
                          </td>
                          <td>{rel.id}</td>
                          <td>
                            <button
                              type="button"
                              className="admin-button admin-button--secondary"
                              onClick={() => removeRelatedRecord(node.id, rIdx)}
                            >
                              {tr('Remove')}
                            </button>
                          </td>
                        </tr>
                      )),
                    )}
                    {current.nodes.every(
                      (n) => !(n.relatedRecords ?? []).length,
                    ) ? (
                      <tr>
                        <td colSpan={4}>
                          <EmptyState
                            icon={LinkIcon}
                            title={tr('No related records configured.')}
                            description={tr(
                              'Attach a published record to a node with the form below.',
                            )}
                            className="my-1 border-0 bg-transparent py-6"
                          />
                        </td>
                      </tr>
                    ) : null}
                  </tbody>
                </table>
              </div>

              {/* Add Related Record Form */}
              {current.nodes.length > 0 ? (
                <div className="admin-panel">
                  <h3>{tr('Add related record')}</h3>
                  <div className="admin-filter-bar">
                    <SelectField
                      id="related-node-select"
                      label={tr('Select node')}
                      value={activeNodeForRelated}
                      onChange={setSelectedNodeForRecord}
                      options={current.nodes.map((n) => ({
                        value: n.id,
                        label: `${n.id} (${String(n.label ?? '')})`,
                      }))}
                    />
                    <SelectField
                      id="related-family-select"
                      label={tr('Record family')}
                      value={relatedFamily}
                      onChange={setRelatedFamily}
                      options={GRAPH_RELATED_FAMILIES.map((f) => ({
                        value: f,
                        label: f,
                      }))}
                    />
                    <TextField
                      id="related-record-id"
                      label={tr('Record ID or slug')}
                      value={relatedRecordId}
                      onChange={setRelatedRecordId}
                    />
                    <button
                      type="button"
                      className="admin-button admin-button--secondary"
                      aria-label={`Add related record to ${activeNodeForRelated}`}
                      onClick={() =>
                        addRelatedRecord(
                          activeNodeForRelated,
                          relatedFamily,
                          relatedRecordId,
                        )
                      }
                    >
                      Add related record to {activeNodeForRelated}
                    </button>
                  </div>
                </div>
              ) : null}
            </section>

            {/* Edges & Relations */}
            <section aria-labelledby="edges-title" className="admin-section">
              <h2 id="edges-title">{tr('Edges')}</h2>
              <ul>
                {current.edges.map((edge, index) => {
                  const edgeId = String(edge.id ?? index)
                  return (
                    <li key={edgeId} className="mb-2">
                      {String(edge.source)}→{String(edge.target)}{' '}
                      <span className="muted">
                        ({String(edge.relationType ?? 'relates')})
                      </span>{' '}
                      <button
                        type="button"
                        className="admin-button admin-button--secondary"
                        onClick={() => addReverseEdge(edge)}
                      >
                        {tr('Add reverse direction')}
                      </button>{' '}
                      <button
                        type="button"
                        className="admin-button admin-button--secondary"
                        onClick={() => removeEdge(index)}
                      >
                        {tr('Remove')}
                      </button>
                    </li>
                  )
                })}
              </ul>

              <form onSubmit={handleAddEdge} className="admin-filter-bar">
                <TextField
                  id="new-edge-source"
                  label={tr('Source node ID')}
                  value={newEdgeSource}
                  onChange={setNewEdgeSource}
                />
                <TextField
                  id="new-edge-target"
                  label={tr('Target node ID')}
                  value={newEdgeTarget}
                  onChange={setNewEdgeTarget}
                />
                <SelectField
                  id="new-edge-relation"
                  label={tr('Relation type')}
                  value={newEdgeRelation}
                  onChange={setNewEdgeRelation}
                  options={GRAPH_RELATION_TYPES.map((r) => ({
                    value: r,
                    label: r,
                  }))}
                />
                <button
                  type="submit"
                  className="admin-button admin-button--secondary"
                >
                  {tr('Add edge')}
                </button>
              </form>
            </section>

            {/* Groups */}
            <section aria-labelledby="groups-title" className="admin-section">
              <h2 id="groups-title">{tr('Groups')}</h2>
              <ul>
                {current.groups.map((group, index) => (
                  <li key={index}>
                    <strong>{String(group.name)}</strong>:{' '}
                    {(group.nodeIds as string[] | undefined)?.join(', ')}
                  </li>
                ))}
              </ul>
            </section>
          </fieldset>

          {/* Save & Activate Actions */}
          <p className="admin-actions admin-savebar">
            <button
              type="button"
              className="admin-button"
              disabled={save.isPending || data.status !== 'draft'}
              onClick={() => void handleSave()}
            >
              {save.isPending ? 'Saving…' : tr('Save payload')}
            </button>{' '}
            {data.status === 'draft' ? (
              <button
                type="button"
                className="admin-button admin-button--secondary"
                disabled={activate.isPending || dirty}
                title={
                  dirty ? tr('Save the payload before activating.') : undefined
                }
                onClick={() => void handleActivate()}
              >
                {tr('Activate')}
              </button>
            ) : null}
            {dirty ? (
              <span role="status" className="admin-meta self-center">
                {tr('Unsaved changes')}
              </span>
            ) : null}
          </p>

          {/* Validation Report */}
          <section aria-labelledby="validation-title" className="admin-section">
            <h2 id="validation-title">{tr('Validation')}</h2>
            <button
              type="button"
              className="admin-button admin-button--secondary"
              onClick={() => {
                setValidationRun(true)
                void validation.refetch()
              }}
            >
              {tr('Run validation')}
            </button>
            {(validation.data?.issues ?? []).length > 0 ? (
              <Notice tone="error" title={tr('Validator found problems')}>
                <ul>
                  {(validation.data?.issues ?? []).map((issue, index) => (
                    <li key={index}>
                      <strong>{String(issue.code)}</strong>
                      {issue.nodeId ? ` (Node: ${String(issue.nodeId)})` : ''}
                      {issue.edgeId ? ` (Edge: ${String(issue.edgeId)})` : ''}
                    </li>
                  ))}
                </ul>
              </Notice>
            ) : validationRun && validation.data ? (
              <p role="status">{tr('Validator reports no issues.')}</p>
            ) : null}
          </section>
        </>
      ) : null}
    </main>
  )
}
