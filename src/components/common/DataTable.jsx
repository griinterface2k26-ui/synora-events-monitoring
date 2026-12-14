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
        <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
          <thead className="bg-slate-100/95 text-[11px] font-bold uppercase tracking-wider text-slate-700">
            <tr>
              {columns.map((col) => (
                <th key={col.key} className={`px-4 py-3.5 whitespace-nowrap ${col.headerClassName || ''}`}>
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200/80 bg-white/95 text-slate-800">
            {data.map((row, rowIndex) => (
              <tr key={rowKey(row, rowIndex)} className="transition-colors hover:bg-blue-50/70">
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
