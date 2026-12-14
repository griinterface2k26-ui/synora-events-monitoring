import { EmptyState } from './EmptyState'
import { LoadingSpinner } from './LoadingSpinner'

export function DataTable({
  columns,
  data,
  loading = false,
  emptyTitle = 'No records found',
  emptyDescription = 'Try adjusting your search or filter criteria.',
  rowKey = (row) => row.id || row.winnerId,
}) {
  if (loading) return <LoadingSpinner />
  if (!data || data.length === 0) {
    return <EmptyState title={emptyTitle} description={emptyDescription} />
  }

  return (
    <div className="saas-card overflow-hidden rounded-2xl print-table-container">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200/70 text-left text-sm">
          <thead className="bg-slate-900/5 text-[11px] font-bold uppercase tracking-wider text-slate-700">
            <tr>
              {columns.map((col) => (
                <th key={col.key} className={`px-4 py-3.5 whitespace-nowrap ${col.headerClassName || ''}`}>
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200/50 bg-white/45">
            {data.map((row, rowIndex) => (
              <tr key={rowKey(row, rowIndex)} className="transition-colors hover:bg-indigo-50/55">
                {columns.map((col) => (
                  <td key={col.key} className={`px-4 py-3.5 align-middle ${col.cellClassName || ''}`}>
                    {col.render ? col.render(row, rowIndex) : row[col.key]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
