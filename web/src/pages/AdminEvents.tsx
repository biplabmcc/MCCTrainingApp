import { api } from '../lib/api'
import { Alert, Badge, Field, Loading, formValues, formatEventDate, useAction, useApi } from '../components/ui'
import type { TrainingEvent } from '../lib/types'

interface AdminEvent extends TrainingEvent { isActive: boolean }

export function AdminEvents() {
  const { data, error, reload } = useApi<AdminEvent[]>('/admin/events')
  const action = useAction()
  if (!data) return <Loading error={error} />

  const save = (id: number | null, success: string) => action.submit(async form => {
    const { title, eventDate, startTime, details, isActive } = formValues(form)
    await api(id ? `/admin/events/${id}` : '/admin/events', {
      method: id ? 'PUT' : 'POST',
      body: {
        title, eventDate, details, isActive: !id || isActive === 'on',
        startTime: startTime ? `${startTime.slice(0, 5)}:00` : null,
      },
    })
    if (!id) form.reset()
    reload()
  }, success)

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-600">Events from today onwards are marked on the home page calendar, where anyone can
        read them without signing in. Do not include personal information, meeting links or passwords.</p>
      <form className="card space-y-3" onSubmit={save(null, 'Event added.')}>
        <EventFields />
        <button className="btn" disabled={action.busy}>Add event</button>
      </form>
      <Alert error={action.error} done={action.done} />
      {!data.length && <p className="card">No events yet.</p>}
      {data.map(e => (
        <form key={e.eventId} className="card space-y-3" onSubmit={save(e.eventId, 'Event saved.')}>
          <p className="text-sm text-slate-500">{formatEventDate(e.eventDate)} · <Badge value={e.isActive ? 'Published' : 'Hidden'} /></p>
          <EventFields item={e} />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="isActive" defaultChecked={e.isActive} />Show on the calendar
          </label>
          <button className="btn" disabled={action.busy}>Save</button>
        </form>
      ))}
    </div>
  )
}

function EventFields({ item }: { item?: AdminEvent }) {
  return (
    <>
      <Field label="Title" name="title" required maxLength={200} defaultValue={item?.title} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Date" name="eventDate" type="date" required defaultValue={item?.eventDate} />
        <Field label="Start time (optional)" name="startTime" type="time" defaultValue={item?.startTime?.slice(0, 5)} />
      </div>
      <label className="label">Details (optional)
        <textarea className="input" name="details" rows={2} maxLength={1000} defaultValue={item?.details ?? ''} />
      </label>
    </>
  )
}
