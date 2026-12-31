import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { renderWithProviders } from '../../test/renderWithProviders'
import { PolicyUnavailableNotice } from './PolicyUnavailableNotice'

describe('PolicyUnavailableNotice', () => {
  it('explains why policy details are unavailable and how to restore them', () => {
    renderWithProviders(<PolicyUnavailableNotice />)

    const paragraphs = screen.getAllByRole('paragraph')
    expect(paragraphs).toHaveLength(2)
    expect(paragraphs[0]).toHaveTextContent("Can't confirm current policy details")
    expect(paragraphs[1]).toHaveTextContent(
      "This Bridle Backend can't report the current limits, allowlist, agents or emergency-stop state, so none are shown rather than a guess. Reading them needs Bridle Backend 0.2.0 or later; ask the operator to upgrade.",
    )
  })
})
