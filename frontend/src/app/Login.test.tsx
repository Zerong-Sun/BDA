import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { http, HttpResponse } from 'msw'
import { server } from '../test/mocks/handlers'
import { renderWithProviders } from '../test/renderWithProviders'
import { LoginPage } from './Login'

describe('LoginPage', () => {
  it('renders the sign-in form after the private realm loads', async () => {
    server.use(http.get('*/api/v2/auth/config', () => HttpResponse.json({ deployment_kind: 'private', registration_mode: 'closed' })))
    renderWithProviders(<LoginPage />)
    expect(screen.queryByRole('button', { name: 'Sign in' })).not.toBeInTheDocument()
    const submit = await screen.findByRole('button', { name: 'Sign in' })
    expect(document.querySelector('form')).toBeTruthy()
    expect(document.querySelector('input[type="password"]')).toBeTruthy()
    expect(submit).toHaveAttribute('data-slot', 'button')
    expect(screen.queryByRole('link', { name: 'Sign in' })).not.toBeInTheDocument()
  })
})
