import * as XLSX from 'xlsx'
import { formatDateTime } from '../utils/formatters'

export function exportWinnersToExcel(winners, filename = 'SYNORA_Winners.xlsx', sheetName = 'Winners') {
  const rows = winners.map((w, index) => ({
    'S.No': index + 1,
    'Event Name': w.eventName || '',
    'Sub-Event': w.subEventName || '',
    'Category': w.category || '',
    'Venue': w.venue || '',
    'Prize Position': w.prizePosition || '',
    'Registration ID': w.registrationId || '',
    'Participant Name': w.participantName || '',
    'College Name': w.collegeName || '',
    'Team Name': w.teamName || '',
    'Team Members': (w.teamMembers || []).map((m) => m.name).join(', '),
    'Status': w.status || '',
    'Coordinator': w.coordinatorName || '',
    'Submitted At': formatDateTime(w.submittedAt),
    'Published At': formatDateTime(w.publishedAt),
  }))

  const worksheet = XLSX.utils.json_to_sheet(rows)
  worksheet['!cols'] = [
    { wch: 6 },
    { wch: 28 },
    { wch: 28 },
    { wch: 18 },
    { wch: 20 },
    { wch: 15 },
    { wch: 16 },
    { wch: 24 },
    { wch: 28 },
    { wch: 18 },
    { wch: 32 },
    { wch: 12 },
    { wch: 20 },
    { wch: 22 },
    { wch: 22 },
  ]

  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName)
  XLSX.writeFile(workbook, filename)
}

export function exportSummaryReportToExcel({ winners, events, filename = 'SYNORA_Full_Report.xlsx' }) {
  const workbook = XLSX.utils.book_new()

  const winnerRows = winners.map((w, idx) => ({
    'S.No': idx + 1,
    'Event': w.eventName,
    'Sub-Event': w.subEventName,
    'Prize': w.prizePosition,
    'Registration ID': w.registrationId,
    'Participant Name': w.participantName,
    'College': w.collegeName,
    'Team': w.teamName || '—',
    'Status': w.status,
    'Published': w.isPublished ? 'Yes' : 'No',
    'Submitted At': formatDateTime(w.submittedAt),
  }))

  const collegeMap = {}
  winners
    .filter((w) => w.status !== 'REJECTED')
    .forEach((w) => {
      const key = w.collegeName || 'Unknown'
      if (!collegeMap[key]) {
        collegeMap[key] = { College: key, 'First Prize': 0, 'Second Prize': 0, 'Third Prize': 0, Total: 0 }
      }
      if (w.prizePosition === 'First Prize') collegeMap[key]['First Prize'] += 1
      else if (w.prizePosition === 'Second Prize') collegeMap[key]['Second Prize'] += 1
      else if (w.prizePosition === 'Third Prize') collegeMap[key]['Third Prize'] += 1
      collegeMap[key].Total += 1
    })

  const eventRows = events.map((ev) => {
    const evWinners = winners.filter((w) => w.eventId === (ev.eventId || ev.id))
    return {
      'Event Name': ev.eventName,
      'Category': ev.category,
      'Venue': ev.venue,
      'Total Entries': evWinners.length,
      'Pending': evWinners.filter((w) => w.status === 'PENDING').length,
      'Approved': evWinners.filter((w) => w.status === 'APPROVED').length,
      'Published': evWinners.filter((w) => w.status === 'PUBLISHED').length,
      'Rejected': evWinners.filter((w) => w.status === 'REJECTED').length,
    }
  })

  XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(winnerRows), 'All Winner Entries')
  XLSX.utils.book_append_sheet(
    workbook,
    XLSX.utils.json_to_sheet(Object.values(collegeMap)),
    'College Summary'
  )
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(eventRows), 'Event Summary')
  XLSX.writeFile(workbook, filename)
}

