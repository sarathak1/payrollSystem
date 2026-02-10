import React from 'react'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import GroupCompanies from '../src/pages/GroupCompanies'

describe('GroupCompanies UI', () => {
  it('submits data via API', async () => {
    const fetchMock = vi.fn(() => Promise.resolve({ ok: true, json: () => Promise.resolve({ g_cid: 'G1', g_company_name: 'Test Co' }) }))
    window.fetch = fetchMock as unknown as typeof fetch

    render(<GroupCompanies />)
    const cidInput = screen.getByPlaceholderText('G CID')
    const nameInput = screen.getByPlaceholderText('Company Name')
    fireEvent.change(cidInput, { target: { value: 'G1' } })
    fireEvent.change(nameInput, { target: { value: 'Test Co' } })
    const form = cidInput.closest('form')
    fireEvent.submit(form)

    await waitFor(() => expect(fetchMock).toHaveBeenCalled())
  })
})
