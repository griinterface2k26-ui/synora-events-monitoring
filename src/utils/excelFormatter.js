import * as XLSX from 'xlsx-js-style'

const CENTER_HEADERS = new Set([
  's.no',
  'unique id',
  'registration id',
  'phone',
  'year',
  'payment date',
  'prize',
  'prize position',
  'status',
  'published',
  'action',
  'total',
  'first prize',
  'second prize',
  'third prize',
  'total entries',
  'pending',
  'approved',
  'rejected',
])

const TABLE_BORDER = {
  top: { style: 'thin', color: { rgb: 'CBD5E1' } },
  bottom: { style: 'thin', color: { rgb: 'CBD5E1' } },
  left: { style: 'thin', color: { rgb: 'CBD5E1' } },
  right: { style: 'thin', color: { rgb: 'CBD5E1' } },
}

const HEADER_STYLE = {
  fill: { patternType: 'solid', fgColor: { rgb: '14233B' } },
  font: { name: 'Calibri', sz: 11, bold: true, color: { rgb: 'FFFFFF' } },
  alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
  border: {
    top: { style: 'thin', color: { rgb: '14233B' } },
    bottom: { style: 'medium', color: { rgb: 'D6AD55' } },
    left: { style: 'thin', color: { rgb: '243B61' } },
    right: { style: 'thin', color: { rgb: '243B61' } },
  },
}

/**
 * Builds a styled, aligned, bordered Excel worksheet with Navy/Gold header and auto-fitted columns.
 */
export function buildStyledSheet(rows) {
  if (!rows || rows.length === 0) {
    const emptyWs = XLSX.utils.aoa_to_sheet([['No records available']])
    emptyWs['A1'].s = {
      font: { name: 'Calibri', sz: 11, italic: true, color: { rgb: '64748B' } },
      alignment: { horizontal: 'center', vertical: 'center' },
    }
    emptyWs['!cols'] = [{ wch: 28 }]
    return emptyWs
  }

  const headers = Object.keys(rows[0])
  const ws = XLSX.utils.json_to_sheet(rows)
  const range = XLSX.utils.decode_range(ws['!ref'])

  // Compute auto-fitted column widths
  const colWidths = headers.map((header) => {
    let maxLen = header.length
    rows.forEach((row) => {
      const val = String(row[header] ?? '')
      const firstLineLen = val.split('\n')[0].length
      if (firstLineLen > maxLen) maxLen = firstLineLen
    })
    return { wch: Math.min(Math.max(maxLen + 4, 10), 44) }
  })
  ws['!cols'] = colWidths

  // Set header + data row heights
  const rowHeights = [{ hpt: 28 }]
  for (let i = 0; i < rows.length; i += 1) {
    rowHeights.push({ hpt: 22 })
  }
  ws['!rows'] = rowHeights

  // Apply styles to every cell
  for (let r = range.s.r; r <= range.e.r; r += 1) {
    for (let c = range.s.c; c <= range.e.c; c += 1) {
      const addr = XLSX.utils.encode_cell({ r, c })
      if (!ws[addr]) ws[addr] = { t: 's', v: '' }

      if (r === 0) {
        ws[addr].s = HEADER_STYLE
      } else {
        const headerLower = String(headers[c] || '').trim().toLowerCase()
        const isCenter = CENTER_HEADERS.has(headerLower)
        const isOddRow = r % 2 === 1
        ws[addr].s = {
          fill: {
            patternType: 'solid',
            fgColor: { rgb: isOddRow ? 'FFFFFF' : 'F8FAFC' },
          },
          font: { name: 'Calibri', sz: 10, color: { rgb: '0F172A' } },
          alignment: {
            horizontal: isCenter ? 'center' : 'left',
            vertical: 'center',
            wrapText: true,
          },
          border: TABLE_BORDER,
        }
      }
    }
  }

  // Enable Excel table filter dropdowns on header row
  ws['!autofilter'] = { ref: ws['!ref'] }

  return ws
}

export { XLSX }

