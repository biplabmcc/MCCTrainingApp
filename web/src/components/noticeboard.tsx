import type { Notice } from '../lib/types'
import { Loading, useApi } from './ui'

export function Noticeboard() {
  const { data, error } = useApi<Notice[]>('/notices')
  return (
    <aside aria-labelledby="notices-title" className="w-full rounded-lg bg-white p-4 text-ink shadow-lg md:min-w-0 md:flex-1 xl:w-80 xl:flex-none">
      <h2 id="notices-title" className="text-lg">Noticeboard</h2>
      {!data ? <Loading error={error} /> : !data.length ? <p className="mt-2 text-sm text-slate-600">There are no notices right now.</p> : (
        <ul tabIndex={0} aria-labelledby="notices-title" className="mt-2 max-h-72 divide-y divide-slate-200 overflow-y-auto">
          {data.map(n => (
            <li key={n.noticeId} className="py-3 break-words">
              <h3 className="text-sm font-bold">{n.title}</h3>
              <p className="mt-1 text-sm whitespace-pre-line text-slate-600">{n.message}</p>
              <time className="mt-1 block text-xs text-slate-500" dateTime={n.createdAt}>
                {new Date(n.createdAt).toLocaleDateString()}
              </time>
            </li>
          ))}
        </ul>
      )}
    </aside>
  )
}
