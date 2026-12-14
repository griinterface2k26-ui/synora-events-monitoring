import { describe, expect, it, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { ToastProvider } from '../contexts/ToastContext'
import { SettingsProvider } from '../contexts/SettingsContext'
import { LiveResultsPage } from '../pages/LiveResultsPage'
import { CertificatesPage } from '../pages/CertificatesPage'
import { ProtectedAdminRoute } from '../components/common/ProtectedAdminRoute'

const mockWinners = [
  {
    id: 'w1',
    eventId: 'evt-prompt-engineering',
    eventName: 'Prompt Engineering – PromptX',
    subEventId: 'sub-promptx-level-1',
    subEventName: 'Level 1 – AI Video Creation',
    venue: 'II MCA Classroom',
    participantName: 'Arun Kumar',
    registrationId: 'ICM26-001',
    collegeName: 'ABC College',
    prizePosition: 'First Prize',
    status: 'PUBLISHED',
    isPublished: true,
  },
  {
    id: 'w2',
    eventId: 'evt-debugging',
    eventName: 'Debugging – Bug Busters',
    subEventId: 'sub-debugging-main',
    subEventName: 'Debugging (Bug Busters)',
    venue: 'Lab II',
    participantName: 'Hidden Pending Student',
    registrationId: 'ICM26-099',
    collegeName: 'Secret College',
    prizePosition: 'First Prize',
    status: 'PENDING',
    isPublished: false,
  },
  {
    id: 'w3',
    eventId: 'evt-paper-presentation',
    eventName: 'Paper Presentation – TechVista',
    subEventId: 'sub-paper-presentation-main',
    subEventName: 'Paper Presentation (TechVista)',
    venue: 'VC Hall',
    participantName: 'Priya',
    registrationId: 'ICM26-002',
    collegeName: 'XYZ College',
    prizePosition: 'First Prize',
    status: 'PUBLISHED',
    isPublished: true,
  },
]

vi.mock('../services/winnerService', () => ({
  subscribePublishedWinners: (cb) => {
    cb(mockWinners, { fromCache: false })
    return () => {}
  },
}))

vi.mock('../services/eventService', () => ({
  subscribeEvents: (cb) => {
    cb([
      { id: 'evt-prompt-engineering', eventId: 'evt-prompt-engineering', eventName: 'Prompt Engineering – PromptX' },
      { id: 'evt-paper-presentation', eventId: 'evt-paper-presentation', eventName: 'Paper Presentation – TechVista' },
    ])
    return () => {}
  },
}))

vi.mock('../contexts/AuthContext', () => ({
  useAuth: () => ({ isAdmin: false, loading: false }),
}))

describe('EventSync Critical Page & Security Workflows', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('LiveResultsPage displays ONLY PUBLISHED + isPublished=true records and never pending records', () => {
    render(
      <MemoryRouter>
        <SettingsProvider>
          <LiveResultsPage />
        </SettingsProvider>
      </MemoryRouter>
    )

    expect(screen.getByText('Arun Kumar')).toBeInTheDocument()
    expect(screen.getByText('Priya')).toBeInTheDocument()
    expect(screen.queryByText('Hidden Pending Student')).not.toBeInTheDocument()
  })

  it('CertificatesPage supports searching by participant name and registration ID', () => {
    render(
      <MemoryRouter>
        <ToastProvider>
          <SettingsProvider>
            <CertificatesPage />
          </SettingsProvider>
        </ToastProvider>
      </MemoryRouter>
    )

    expect(screen.getByText('Arun Kumar')).toBeInTheDocument()
    expect(screen.getByText('Priya')).toBeInTheDocument()
    expect(screen.queryByText('Hidden Pending Student')).not.toBeInTheDocument()

    const searchInput = screen.getByPlaceholderText(/Search by participant name/i)
    fireEvent.change(searchInput, { target: { value: 'ICM26-002' } })

    expect(screen.getByText('Priya')).toBeInTheDocument()
    expect(screen.queryByText('Arun Kumar')).not.toBeInTheDocument()
  })

  it('ProtectedAdminRoute redirects unauthenticated users to /admin/login', () => {
    render(
      <MemoryRouter initialEntries={['/admin/dashboard']}>
        <Routes>
          <Route
            path="/admin/dashboard"
            element={
              <ProtectedAdminRoute>
                <div>Secret Admin Panel</div>
              </ProtectedAdminRoute>
            }
          />
          <Route path="/admin/login" element={<div>Admin Login Page</div>} />
        </Routes>
      </MemoryRouter>
    )

    expect(screen.getByText('Admin Login Page')).toBeInTheDocument()
    expect(screen.queryByText('Secret Admin Panel')).not.toBeInTheDocument()
  })
})

