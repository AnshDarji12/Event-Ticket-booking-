import { AnimatePresence, motion } from 'framer-motion';
import {
  CalendarDays,
  Edit3,
  LoaderCircle,
  MapPin,
  Plus,
  Search,
  Ticket,
  Trash2,
  Users,
  X
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { api, ApiError, type EventCategory, type EventFormInput, type EventItem } from '../api/client';
import { useAuth } from '../context/AuthContext';
import type { Notice } from '../App';

const categoryOptions: EventCategory[] = ['CONCERT', 'CONFERENCE', 'SPORTS', 'THEATRE'];

function toLocalDateTime(value?: string): string {
  const date = value ? new Date(value) : new Date(Date.now() + 86_400_000);
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

function EventEditor({
  initial,
  onClose,
  onSave
}: {
  initial?: EventItem;
  onClose: () => void;
  onSave: (event: EventFormInput) => Promise<void>;
}) {
  const [eventCode, setEventCode] = useState(initial?.eventCode ?? '');
  const [name, setName] = useState(initial?.name ?? '');
  const [venue, setVenue] = useState(initial?.venue ?? '');
  const [category, setCategory] = useState<EventCategory>(initial?.category ?? 'CONCERT');
  const [startAt, setStartAt] = useState(toLocalDateTime(initial?.startAt));
  const [price, setPrice] = useState(initial?.price.toString() ?? '');
  const [seatsTotal, setSeatsTotal] = useState(initial?.seatsTotal.toString() ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      await onSave({
        eventCode: eventCode.trim(),
        name: name.trim(),
        venue: venue.trim(),
        category,
        startAt: new Date(startAt).toISOString(),
        price: Number(price),
        seatsTotal: Number(seatsTotal)
      });
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Could not save event. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <motion.section className="admin-dialog" role="dialog" aria-modal="true" aria-labelledby="editor-title" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 14 }}>
        <button className="dialog-close" onClick={onClose} aria-label="Close dialog"><X size={18} /></button>
        <p className="eyebrow">{initial ? 'REFINE THE DETAILS' : 'PUT SOMETHING ON THE CALENDAR'}</p>
        <h2 id="editor-title">{initial ? 'Edit event' : 'Create an event'}</h2>
        <p className="admin-dialog-subtitle">Make it a night worth showing up for.</p>
        <form className="admin-form" onSubmit={submit}>
          <div className="form-grid">
            <label className="field"><span>Event name</span><input value={name} onChange={(e) => setName(e.target.value)} minLength={3} maxLength={120} required placeholder="The Midnight Sessions" /></label>
            <label className="field"><span>Event code</span><input value={eventCode} onChange={(e) => setEventCode(e.target.value)} minLength={3} maxLength={20} required placeholder="MIDNIGHT-01" /></label>
          </div>
          <div className="form-grid">
            <label className="field"><span>Venue</span><input value={venue} onChange={(e) => setVenue(e.target.value)} minLength={3} maxLength={120} required placeholder="The Old Foundry" /></label>
            <label className="field"><span>Category</span><select value={category} onChange={(e) => setCategory(e.target.value as EventCategory)}>{categoryOptions.map((option) => <option key={option} value={option}>{option}</option>)}</select></label>
          </div>
          <div className="form-grid form-grid-three">
            <label className="field"><span>Date & time</span><input type="datetime-local" value={startAt} onChange={(e) => setStartAt(e.target.value)} required /></label>
            <label className="field"><span>Ticket price ($)</span><input type="number" min="0" max="1000000" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} required placeholder="35.00" /></label>
            <label className="field"><span>Total seats</span><input type="number" min="1" max="1000000" step="1" value={seatsTotal} onChange={(e) => setSeatsTotal(e.target.value)} required placeholder="120" disabled={Boolean(initial)} />{initial && <small>Use “Add seats” to increase capacity safely.</small>}</label>
          </div>
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="dialog-actions"><button type="button" className="button button-outline" onClick={onClose}>Cancel</button><button className="button button-dark" disabled={saving}>{saving ? <><LoaderCircle className="spin" size={16} /> Saving…</> : initial ? 'Save changes' : <><Plus size={16} /> Publish event</>}</button></div>
        </form>
      </motion.section>
    </div>
  );
}

function AddSeatsDialog({ event, onClose, onAdd }: { event: EventItem; onClose: () => void; onAdd: (seats: number) => Promise<void> }) {
  const [seats, setSeats] = useState(10);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  async function submit(eventForm: FormEvent<HTMLFormElement>): Promise<void> {
    eventForm.preventDefault();
    setSaving(true);
    setError('');
    try {
      await onAdd(seats);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Could not add seats.');
    } finally {
      setSaving(false);
    }
  }
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <motion.section className="small-dialog" role="dialog" aria-modal="true" aria-labelledby="seats-title" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 12 }}>
        <button className="dialog-close" onClick={onClose} aria-label="Close dialog"><X size={18} /></button>
        <span className="admin-action-icon"><Users size={20} /></span>
        <p className="eyebrow">CAPACITY UPDATE</p><h2 id="seats-title">Add more seats</h2><p className="admin-dialog-subtitle">{event.name} · {event.seatsAvailable} currently available</p>
        <form onSubmit={submit}>
          <label className="field"><span>Number of additional seats</span><input type="number" min="1" max="1000000" value={seats} onChange={(e) => setSeats(Math.max(1, Number(e.target.value) || 1))} required /></label>
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="dialog-actions"><button type="button" className="button button-outline" onClick={onClose}>Cancel</button><button className="button button-dark" disabled={saving}>{saving ? 'Adding…' : 'Add seats'}</button></div>
        </form>
      </motion.section>
    </div>
  );
}

export function AdminPage({ notify }: { notify: (message: string, kind?: Notice['kind']) => void }) {
  const { session } = useAuth();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [editorEvent, setEditorEvent] = useState<EventItem | null | undefined>();
  const [seatsEvent, setSeatsEvent] = useState<EventItem | null>(null);
  const [busyEvent, setBusyEvent] = useState('');

  async function loadEvents(): Promise<void> {
    if (!session) return;
    setLoading(true);
    setError('');
    try {
      const result = await api.listEvents(session.token);
      setEvents(result.items);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Could not load events.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadEvents();
  }, [session?.token]);

  async function saveEvent(event: EventFormInput): Promise<void> {
    if (!session) return;
    if (editorEvent) await api.updateEvent(session.token, editorEvent.id, event);
    else await api.createEvent(session.token, event);
    setEditorEvent(undefined);
    notify(editorEvent ? 'Event details updated.' : 'Your event is live.');
    await loadEvents();
  }

  async function removeEvent(event: EventItem): Promise<void> {
    if (!session || !window.confirm(`Delete “${event.name}”? This cannot be undone.`)) return;
    setBusyEvent(event.id);
    try {
      await api.deleteEvent(session.token, event.id);
      notify('Event deleted.');
      await loadEvents();
    } catch (caught) {
      notify(caught instanceof ApiError ? caught.message : 'Could not delete the event.', 'error');
    } finally {
      setBusyEvent('');
    }
  }

  async function addSeats(seats: number): Promise<void> {
    if (!session || !seatsEvent) return;
    await api.addSeats(session.token, seatsEvent.id, seats);
    setSeatsEvent(null);
    notify(`${seats} new seats added.`);
    await loadEvents();
  }

  const filtered = events.filter((event) =>
    `${event.name} ${event.venue} ${event.eventCode}`.toLowerCase().includes(query.toLowerCase())
  );
  const seatsSold = events.reduce((sum, event) => sum + event.seatsTotal - event.seatsAvailable, 0);

  return (
    <section className="admin-page">
      <div className="admin-welcome">
        <div><p className="eyebrow">YOUR BACKSTAGE PASS</p><h2>Make the moments happen.</h2><p>Bring your next idea to life. Your events, audience, and seats — all in one place.</p></div>
        <button className="button button-lime" onClick={() => setEditorEvent(null)}><Plus size={17} /> Create event</button>
        <div className="admin-spark admin-spark-one" /><div className="admin-spark admin-spark-two" />
      </div>
      <div className="admin-stats gap-2 sm:gap-[13px]">
        <div className="admin-stat"><span className="admin-stat-icon"><CalendarDays size={17} /></span><span className="admin-stat-label">UPCOMING EVENTS</span><strong>{events.length.toString().padStart(2, '0')}</strong><span className="admin-stat-foot">In your calendar</span></div>
        <div className="admin-stat"><span className="admin-stat-icon admin-stat-icon-warm"><Ticket size={17} /></span><span className="admin-stat-label">SEATS RESERVED</span><strong>{seatsSold.toLocaleString()}</strong><span className="admin-stat-foot">Across upcoming events</span></div>
        <div className="admin-stat"><span className="admin-stat-icon admin-stat-icon-purple"><Users size={17} /></span><span className="admin-stat-label">AVAILABLE SEATS</span><strong>{events.reduce((sum, event) => sum + event.seatsAvailable, 0).toLocaleString()}</strong><span className="admin-stat-foot">Ready for your crowd</span></div>
      </div>
      <div className="admin-events-head">
        <div><p className="eyebrow">THE LINEUP</p><h2>Your events</h2></div>
        <label className="admin-search"><Search size={16} /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search your events" aria-label="Search events" /></label>
      </div>
      {error && <div className="inline-error" role="alert">{error}<button onClick={() => void loadEvents()}>Try again</button></div>}
      {loading ? <div className="booking-skeleton"><div /><div /></div> : filtered.length ? (
        <div className="admin-event-list">
          {filtered.map((event, index) => (
            <motion.article className="admin-event-row" key={event.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.04 }}>
              <div className="admin-row-date"><span>{new Intl.DateTimeFormat('en', { month: 'short' }).format(new Date(event.startAt)).toUpperCase()}</span><strong>{new Intl.DateTimeFormat('en', { day: '2-digit' }).format(new Date(event.startAt))}</strong></div>
              <div className="admin-row-main"><h3>{event.name}</h3><p><MapPin size={13} /> {event.venue} <span className="meta-dot">·</span> {event.category}</p></div>
              <div className="admin-row-capacity"><span>SEATS LEFT</span><strong>{event.seatsAvailable}<small> / {event.seatsTotal}</small></strong><div className="capacity-track"><i style={{ width: `${event.seatsTotal > 0 ? ((event.seatsTotal - event.seatsAvailable) / event.seatsTotal) * 100 : 0}%` }} /></div></div>
              <div className="admin-row-price"><span>FROM</span><strong>${event.price.toFixed(2)}</strong></div>
              <div className="admin-row-actions">
                <button className="icon-button" onClick={() => setSeatsEvent(event)} aria-label={`Add seats to ${event.name}`} title="Add seats"><Users size={16} /></button>
                <button className="icon-button" onClick={() => setEditorEvent(event)} aria-label={`Edit ${event.name}`} title="Edit event"><Edit3 size={16} /></button>
                <button className="icon-button icon-danger" onClick={() => void removeEvent(event)} disabled={busyEvent === event.id} aria-label={`Delete ${event.name}`} title="Delete event">{busyEvent === event.id ? <LoaderCircle className="spin" size={16} /> : <Trash2 size={16} />}</button>
              </div>
            </motion.article>
          ))}
        </div>
      ) : (
        <div className="empty-state admin-empty"><div className="empty-icon"><CalendarDays size={23} /></div><p className="eyebrow">THE STAGE IS YOURS</p><h3>No events on the calendar.</h3><p>Create your first event and give your community something to look forward to.</p><button className="button button-dark" onClick={() => setEditorEvent(null)}><Plus size={16} /> Create an event</button></div>
      )}
      <AnimatePresence>
        {editorEvent !== undefined && <EventEditor initial={editorEvent ?? undefined} onClose={() => setEditorEvent(undefined)} onSave={saveEvent} />}
        {seatsEvent && <AddSeatsDialog event={seatsEvent} onClose={() => setSeatsEvent(null)} onAdd={addSeats} />}
      </AnimatePresence>
    </section>
  );
}
