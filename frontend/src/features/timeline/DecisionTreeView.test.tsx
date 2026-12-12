import { cleanup, fireEvent, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '../../test/renderWithProviders'
import { TimelineEntrySchema, type TimelineEntry } from '../../lib/schemas/timeline'
import type { ResearchGoal } from '../../lib/api/researchGoals'
import { DecisionTreeView } from './DecisionTreeView'

afterEach(cleanup)

function entry(id: string, overrides: Partial<TimelineEntry> = {}): TimelineEntry {
  return TimelineEntrySchema.parse({
    id,
    project_id: 'p1',
    occurred_at: '2026-08-03T09:00:00Z',
    entry_type: 'decision',
    phase: '',
    title: id,
    summary: '',
    body: '',
    outcome: 'unspecified',
    provenance: {},
    code_refs: [],
    supersedes_id: null,
    caused_by_id: null,
    tags: [],
    created_by: null,
    version: 1,
    created_at: '2026-08-03T09:00:00Z',
    updated_at: '2026-08-03T09:00:00Z',
    ...overrides,
  })
}

function goal(id: string, entryIds: string[] = []): ResearchGoal {
  return {
    id,
    project_id: 'p1',
    parent_id: null,
    title: id,
    detail: '',
    status: 'open',
    sort_order: 0,
    tags: [],
    version: 1,
    created_at: '2026-08-01T00:00:00Z',
    updated_at: '2026-08-01T00:00:00Z',
    links: entryIds.map((resourceId, index) => ({
      id: `${id}-l${index}`,
      goal_id: id,
      resource_type: 'timeline_entry',
      resource_id: resourceId,
      note: '',
    })),
  } as ResearchGoal
}

describe('DecisionTreeView', () => {
  it('keeps the pending decision, next judgement and trigger above collapsed history', () => {
    const pending = entry('review', { title: 'Choose the next validation step', tags: ['待审核'], caused_by_id: 'basis' })
    const basis = entry('basis', { title: 'The batch review', entry_type: 'result' })
    const past = entry('past', { title: 'Earlier branch decision' })
    renderWithProviders(<DecisionTreeView
      goals={[
        goal('Historical work', ['past']),
        {
          ...goal('Current review', ['review']),
          decision_contract: { next_decision: 'Confirm the review owner and the required evidence.' },
        },
      ]}
      entries={[past, pending]}
      allEntries={[past, pending, basis]}
      actions={{ projectId: 'p1', onEdit: () => {} }}
    />)
    const focus = within(screen.getByRole('region', { name: 'Needs attention' }))
    expect(focus.getByText('Choose the next validation step')).toBeVisible()
    expect(focus.getByText('Confirm the review owner and the required evidence.')).toBeVisible()
    expect(focus.getByRole('link', { name: 'The batch review' })).toHaveAttribute(
      'href', '#/research?project=p1&tab=timeline&timeline_view=timeline&timeline_entry=basis',
    )
    expect(screen.getAllByText('Choose the next validation step')).toHaveLength(1)
    const historicalBranch = screen.getByRole('button', { name: /Historical work/ })
    expect(historicalBranch).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(historicalBranch)
    expect(screen.getByText('Earlier branch decision')).toBeVisible()
  })

  it('shows the decision number so the tree and DECISIONS.md can be read together', () => {
    renderWithProviders(
      <DecisionTreeView goals={[goal('g', ['d'])]} entries={[entry('d', { decision_ref: 'D105' })]} />,
    )
    expect(screen.getByText('D105')).toBeInTheDocument()
  })

  it('marks a decision that rests on nothing the platform can resolve', () => {
    // Rendering it identically to a well-evidenced one is how the record reads as
    // complete while pointing at almost nothing.
    renderWithProviders(<DecisionTreeView goals={[goal('g', ['d'])]} entries={[entry('d')]} />)
    expect(screen.getByText(/no evidence linked/i)).toBeInTheDocument()
  })

  it('does not mark a decision that cites evidence', () => {
    renderWithProviders(
      <DecisionTreeView goals={[goal('g', ['d'])]} entries={[entry('d', { provenance: { job_ids: ['j'] } })]} />,
    )
    expect(screen.queryByText(/no evidence linked/i)).not.toBeInTheDocument()
  })

  it('shows both lane marks for a decision that spans dry and wet', () => {
    renderWithProviders(
      <DecisionTreeView
        goals={[goal('g', ['d'])]}
        entries={[entry('d', { lane: 'both', provenance: { protein_ids: ['p'], job_ids: ['j'] } })]}
      />,
    )
    expect(screen.getByText('Dry')).toBeInTheDocument()
    expect(screen.getByText('Wet')).toBeInTheDocument()
  })

  it('flags a wet-lane claim whose evidence is not actually bench evidence', () => {
    renderWithProviders(
      <DecisionTreeView
        goals={[goal('g', ['d'])]}
        entries={[entry('d', { lane: 'wet', provenance: { external_refs: ['lsf:4229553'] } })]}
      />,
    )
    expect(screen.getByText(/no bench evidence linked/i)).toBeInTheDocument()
  })

  it('lists decisions that hang off no goal instead of hiding them', () => {
    renderWithProviders(<DecisionTreeView goals={[goal('g')]} entries={[entry('loose')]} />)
    expect(screen.getByText(/not attached to any goal/i)).toBeInTheDocument()
    expect(screen.getByText('loose')).toBeInTheDocument()
  })

  it('says what to do when there is nothing to draw yet', () => {
    renderWithProviders(<DecisionTreeView goals={[]} entries={[]} />)
    expect(screen.getByText(/no goals or decisions to draw yet/i)).toBeInTheDocument()
  })
})

describe('editing from the tree', () => {
  const decision = {
    ...entry('d'),
    id: 'd-edit',
    decision_ref: 'D7',
    title: 'a gate decision',
  }

  it('renders read-only when no actions are given', () => {
    renderWithProviders(<DecisionTreeView goals={[]} entries={[decision]} />)
    expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument()
  })

  it('offers edit and attach on an unattached decision when actions are given', () => {
    // The tree is the default view and every seeded decision lands unattached, so the
    // control that fixes that has to be reachable without switching tabs.
    renderWithProviders(
      <DecisionTreeView
        goals={[]}
        entries={[decision]}
        actions={{ projectId: 'p1', onEdit: () => {} }}
      />,
    )
    expect(screen.getByRole('button', { name: 'Edit' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /goal/i })).toBeInTheDocument()
  })

  it('hands the entry back to the caller', () => {
    const onEdit = vi.fn()
    renderWithProviders(
      <DecisionTreeView goals={[]} entries={[decision]} actions={{ projectId: 'p1', onEdit }} />,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }))
    expect(onEdit).toHaveBeenCalledWith(expect.objectContaining({ id: 'd-edit' }))
  })
})

describe('attribution on a decision card', () => {
  it('marks an agent-decided entry, because nothing human reviewed it', () => {
    renderWithProviders(
      <DecisionTreeView goals={[goal('g', ['d'])]} entries={[entry('d', { decided_by: 'agent' })]} />,
    )
    expect(screen.getByText(/decided by an agent/i)).toBeInTheDocument()
  })

  it('distinguishes agent-drafted-and-accepted from both neighbours', () => {
    renderWithProviders(
      <DecisionTreeView
        goals={[goal('g', ['d'])]}
        entries={[entry('d', { decided_by: 'agent_proposed_human_confirmed' })]}
      />,
    )
    expect(screen.getByText(/agent drafted, person accepted/i)).toBeInTheDocument()
  })

  it('says nothing when the record says nothing', () => {
    // A badge on every seeded row would bury the rows that do carry an attribution,
    // which is the only reason to show it at all.
    renderWithProviders(
      <DecisionTreeView goals={[goal('g', ['d'])]} entries={[entry('d')]} />,
    )
    expect(screen.queryByText(/attribution not stated/i)).not.toBeInTheDocument()
  })
})
