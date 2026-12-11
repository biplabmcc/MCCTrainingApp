import { api } from '../lib/api'
import { Alert, Badge, Field, Loading, formValues, formatEventDate, useAction, useApi } from '../components/ui'
import type { TrainingEvent } from '../lib/types'

interface AdminEvent extends TrainingEvent { isActive: boolean }

export function AdminEvents() {
  const { data, error, reload } = useApi<AdminEvent[]>('/admin/events')
  if (!data) return <Loading error={error} />
  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-600">Events from today onwards are marked on the home page calendar, where anyone can
        read them without signing in. Do not include personal information, meeting links or passwords.</p>
      <EventForm onSaved={reload} />
      {!data.length && <p className="card">No events yet.</p>}
      {data.map(e => <EventForm key={e.eventId} item={e} onSaved={reload} />)}
    </div>
  )
}

/** Adds an event, or edits one. Each form shows its own result beside its button. */
function EventForm({ item, onSaved }: { item?: AdminEvent; onSaved: () => void }) {
  const action = useAction()
  return (
    <form className="card space-y-3" onSubmit={action.submit(async form => {
      const { title, eventDate, startTime, details, isActive } = formValues(form)
      await api(item ? `/admin/events/${item.eventId}` : '/admin/events', {
        method: item ? 'PUT' : 'POST',
        body: {
          title, eventDate, details, isActive: !item || isActive === 'on',
          startTime: startTime ? `${startTime.slice(0, 5)}:00` : null,
        },
      })
      if (!item) form.reset()
      onSaved()
    }, item ? 'Event saved.' : 'Event added.')}>
      {item && (
        <p className="text-sm text-slate-500">{formatEventDate(item.eventDate)} · <Badge value={item.isActive ? 'Published' : 'Hidden'} /></p>
      )}
      <EventFields item={item} />
      {item && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="isActive" defaultChecked={item.isActive} />Show on the calendar
        </label>
      )}
      <button className="btn" disabled={action.busy}>{item ? 'Save' : 'Add event'}</button>
      <Alert error={action.error} done={action.done} />
    </form>
  )
}

function EventFields({ item }: { item?: AdminEvent }) {
  return (
    <>
      <Field label="Title" name="title" required maxLength={200} defaultValue={item?.title} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Date" name="eventDate" type="date" required max="9999-12-31" defaultValue={item?.eventDate} />
        <Field label="Start time (optional)" name="startTime" type="time" defaultValue={item?.startTime?.slice(0, 5)} />
      </div>
      <label className="label">Details (optional)
        <textarea className="input" name="details" rows={2} maxLength={1000} defaultValue={item?.details ?? ''} />
      </label>
    </>
  )
}
