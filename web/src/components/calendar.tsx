import { useState } from 'react'
import type { TrainingEvent } from '../lib/types'
import { Loading, formatEventDate, useApi } from './ui'

const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const navButton = 'grid size-9 place-items-center rounded text-lg hover:bg-slate-100'

/** Month view with today highlighted and upcoming training events marked. */
export function Calendar() {
  const today = new Date()
  const [offset, setOffset] = useState(0) // months away from the current one
  const first = new Date(today.getFullYear(), today.getMonth() + offset, 1)
  const days = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate()
  const cells = [...Array<null>(first.getDay()).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)]
  const weeks = Array.from({ length: Math.ceil(cells.length / 7) }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => cells[w * 7 + d] ?? null))
  const month = first.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
  const prefix = `${first.getFullYear()}-${String(first.getMonth() + 1).padStart(2, '0')}`
  const { data, error } = useApi<TrainingEvent[]>('/events')
  const events = data?.filter(e => e.eventDate.startsWith(prefix)) ?? []

  return (
    <aside aria-label="Calendar" className="w-full shrink-0 rounded-lg bg-white p-4 text-ink shadow-lg md:w-72">
      <div className="flex items-center justify-between gap-2">
        <button type="button" className={navButton} aria-label="Previous month" onClick={() => setOffset(offset - 1)}>‹</button>
        <h2 className="text-lg" aria-live="polite">{month}</h2>
        <button type="button" className={navButton} aria-label="Next month" onClick={() => setOffset(offset + 1)}>›</button>
      </div>
      <table className="mt-2 w-full table-fixed text-center text-sm">
        <thead>
          <tr>
            {weekdays.map(day => (
              <th key={day} scope="col" abbr={day} className="py-1 text-xs font-bold text-slate-500">{day.slice(0, 2)}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((week, w) => (
            <tr key={w}>
              {week.map((day, d) => {
                const isToday = offset === 0 && day === today.getDate()
                const titles = day ? events.filter(e => e.eventDate === `${prefix}-${String(day).padStart(2, '0')}`).map(e => e.title) : []
                const hasEvent = titles.length > 0
                return (
                  <td key={d} className="py-0.5">
                    {day && (
                      <span aria-current={isToday ? 'date' : undefined} title={hasEvent ? titles.join(', ') : undefined}
                        className={`inline-grid size-8 place-items-center rounded-full ${isToday ? 'bg-indigo-600 font-bold text-white'
                          : hasEvent ? 'bg-amber-100 font-bold' : ''} ${hasEvent ? 'ring-2 ring-amber-500' : ''}`}>
                        {day}
                        {hasEvent && <span className="sr-only">, training event: {titles.join(', ')}</span>}
                      </span>
                    )}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-3 border-t border-slate-200 pt-3">
        <h3 className="text-sm font-bold">Upcoming Training</h3>
        {!data ? <Loading error={error} /> : !events.length ? <p className="mt-1 text-sm text-slate-600">{offset < 0 ? 'Past events are not shown.' : 'No upcoming training this month.'}</p> : (
          <ul tabIndex={0} aria-label="Upcoming Training" className="mt-1 max-h-40 divide-y divide-slate-200 overflow-y-auto">
            {events.map(e => (
              <li key={e.eventId} className="py-2 text-sm break-words">
                <p className="font-bold">{e.title}</p>
                <p className="text-xs text-slate-500">{formatEventDate(e.eventDate)}{e.startTime && ` · ${e.startTime.slice(0, 5)}`}</p>
                {e.details && <p className="mt-1 whitespace-pre-line text-slate-600">{e.details}</p>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </aside>
  )
}
