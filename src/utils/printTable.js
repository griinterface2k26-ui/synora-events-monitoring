function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/**
 * Prints a clean, standalone HTML table using a hidden iframe (never blocked by popup blockers).
 */
export function printHtmlTable({ title, subtitle = '', columns = [], rows = [] }) {
  const headersHtml = columns
    .map((col) => `<th>${escapeHtml(col.header)}</th>`)
    .join('')

  const bodyHtml =
    rows.length === 0
      ? `<tr><td colspan="${columns.length}" style="text-align:center;color:#64748b;padding:18px;">No records available</td></tr>`
      : rows
          .map((row, idx) => {
            const cells = columns
              .map((col) => {
                const raw = typeof col.accessor === 'function' ? col.accessor(row, idx) : row[col.key]
                return `<td${col.align === 'center' ? ' class="center"' : ''}>${escapeHtml(raw ?? '—')}</td>`
              })
              .join('')
            return `<tr>${cells}</tr>`
          })
          .join('')

  const html = `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>${escapeHtml(title)}</title>
    <style>
      @page { size: landscape; margin: 12mm; }
      body { font-family: 'Segoe UI', Arial, sans-serif; color: #0f172a; margin: 0; padding: 8px; }
      .header { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 3px solid #14233B; padding-bottom: 10px; margin-bottom: 14px; }
      .brand { font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #2563EB; }
      h1 { margin: 2px 0 0; font-size: 20px; color: #14233B; }
      .sub { margin: 3px 0 0; font-size: 12px; color: #475569; }
      .meta { text-align: right; font-size: 11px; color: #64748b; }
      table { width: 100%; border-collapse: collapse; font-size: 11px; }
      th { background: #14233B; color: #ffffff; font-weight: 700; text-align: left; padding: 8px 7px; border: 1px solid #1e3a5f; border-bottom: 2px solid #D6AD55; }
      td { padding: 6px 7px; border: 1px solid #cbd5e1; vertical-align: top; word-break: break-word; }
      tr:nth-child(even) td { background: #f8fafc; }
      td.center { text-align: center; }
    </style>
  </head>
  <body>
    <div class="header">
      <div>
        <div class="brand">SYNORA 2026 · Inter-College Meet</div>
        <h1>${escapeHtml(title)}</h1>
        ${subtitle ? `<p class="sub">${escapeHtml(subtitle)}</p>` : ''}
      </div>
      <div class="meta">
        Printed: ${escapeHtml(new Date().toLocaleString())}<br/>
        Total Records: ${rows.length}
      </div>
    </div>
    <table>
      <thead><tr>${headersHtml}</tr></thead>
      <tbody>${bodyHtml}</tbody>
    </table>
  </body>
</html>`

  const iframe = document.createElement('iframe')
  iframe.style.position = 'fixed'
  iframe.style.right = '0'
  iframe.style.bottom = '0'
  iframe.style.width = '0'
  iframe.style.height = '0'
  iframe.style.border = '0'
  document.body.appendChild(iframe)

  const doc = iframe.contentWindow?.document
  if (!doc) {
    document.body.removeChild(iframe)
    return
  }
  doc.open()
  doc.write(html)
  doc.close()

  setTimeout(() => {
    iframe.contentWindow?.focus()
    iframe.contentWindow?.print()
    setTimeout(() => {
      if (iframe.parentNode) document.body.removeChild(iframe)
    }, 1000)
  }, 150)
}

