import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowDownRight,
  ArrowUpRight,
  CalendarDays,
  ChevronDown,
  MapPin,
  Music2,
  Send,
  Search,
  Sparkles,
  Theater,
  Ticket,
  Trophy,
  X
} from 'lucide-react';
import { useEffect, useState, type FormEvent, type KeyboardEvent } from 'react';
import {
  api,
  ApiError,
  type AssistantBookingProposal,
  type AssistantChatMessage,
  type EventCategory,
  type EventItem
} from '../api/client';
import { useAuth } from '../context/AuthContext';
import type { Notice } from '../App';

const categories: Array<{ label: string; value: EventCategory | ''; icon: typeof Music2 }> = [
  { label: 'Everything', value: '', icon: Sparkles },
  { label: 'Music', value: 'CONCERT', icon: Music2 },
  { label: 'Ideas', value: 'CONFERENCE', icon: Sparkles },
  { label: 'Sport', value: 'SPORTS', icon: Trophy },
  { label: 'Stage', value: 'THEATRE', icon: Theater }
];

const artStyles: Record<EventCategory, string> = {
  CONCERT: 'art-concert',
  CONFERENCE: 'art-conference',
  SPORTS: 'art-sports',
  THEATRE: 'art-theatre'
};

const eventPhotos: Record<EventCategory, string> = {
  CONCERT: '/images/events/concert.jpg',
  CONFERENCE: '/images/events/conference.jpg',
  SPORTS: '/images/events/sports.jpg',
  THEATRE: '/images/events/theatre.jpg'
};

const categoryNames: Record<EventCategory, string> = {
  CONCERT: 'LIVE MUSIC',
  CONFERENCE: 'IDEAS & CULTURE',
  SPORTS: 'SPORTS',
  THEATRE: 'ON STAGE'
};

function formatEventDate(value: string): { weekday: string; day: string; month: string; time: string } {
  const date = new Date(value);
  return {
    weekday: new Intl.DateTimeFormat('en', { weekday: 'short' }).format(date).toUpperCase(),
    day: new Intl.DateTimeFormat('en', { day: '2-digit' }).format(date),
    month: new Intl.DateTimeFormat('en', { month: 'short' }).format(date).toUpperCase(),
    time: new Intl.DateTimeFormat('en', { hour: 'numeric', minute: '2-digit' }).format(date)
  };
}

function EventArt({ event, featured = false }: { event: EventItem; featured?: boolean }) {
  return (
    <div className={`event-art ${artStyles[event.category]}${featured ? ' event-art-featured' : ''}`}>
      <img className="art-photo" src={eventPhotos[event.category]} alt="" loading={featured ? 'eager' : 'lazy'} />
      <span className="art-category">{categoryNames[event.category]}</span>
      <span className="art-word">{event.name.split(' ')[0]}</span>
      {featured && <span className="art-stamp">GATHER<br />PICK</span>}
    </div>
  );
}

function EventCard({ event, onBook }: { event: EventItem; onBook: (event: EventItem) => void }) {
  const date = formatEventDate(event.startAt);
  const disabled = event.isSoldOut || event.isPast;
  return (
    <motion.article
      className="event-card"
      layout
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      whileHover={{ y: -5 }}
      transition={{ duration: 0.24 }}
    >
      <EventArt event={event} />
      <div className="event-card-body">
        <div className="event-meta-row">
          <span className="event-code">{event.eventCode}</span>
          <span className="event-date-compact"><CalendarDays size={13} /> {date.month} {date.day}</span>
        </div>
        <h3>{event.name}</h3>
        <p className="event-venue"><MapPin size={14} /> {event.venue}</p>
        <div className="event-card-bottom">
          <div className="event-price">
            <strong>${event.price.toFixed(2)}</strong>
            <span> / ticket</span>
          </div>
          <button
            className={`button button-book${disabled ? ' button-disabled' : ''}`}
            onClick={() => onBook(event)}
            disabled={disabled}
          >
            {event.isSoldOut ? 'Sold out' : event.isPast ? 'Event started' : <>Book <ArrowUpRight size={15} /></>}
          </button>
        </div>
      </div>
    </motion.article>
  );
}

function BookingDialog({
  event,
  close,
  onBooked,
  notify
}: {
  event: EventItem;
  close: () => void;
  onBooked: () => void;
  notify: (message: string, kind?: Notice['kind']) => void;
}) {
  const { session } = useAuth();
  const [tickets, setTickets] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const date = formatEventDate(event.startAt);

  async function submit(eventForm: FormEvent<HTMLFormElement>): Promise<void> {
    eventForm.preventDefault();
    if (!session) return;
    setSubmitting(true);
    setError('');
    try {
      await api.book(session.token, event.id, tickets);
      onBooked();
      notify(`${tickets} ${tickets === 1 ? 'ticket' : 'tickets'} booked for ${event.name}.`);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Booking failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <motion.section
        className="booking-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="booking-title"
        initial={{ opacity: 0, y: 20, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 14, scale: 0.98 }}
      >
        <button className="dialog-close" onClick={close} aria-label="Close dialog"><X size={18} /></button>
        <EventArt event={event} featured />
        <div className="dialog-content">
          <p className="eyebrow">{categoryNames[event.category]}</p>
          <h2 id="booking-title">{event.name}</h2>
          <div className="dialog-event-meta">
            <span><CalendarDays size={15} /> {date.weekday}, {date.month} {date.day} · {date.time}</span>
            <span><MapPin size={15} /> {event.venue}</span>
          </div>
          <form onSubmit={submit}>
            <label className="field tickets-field">
              <span>Number of tickets</span>
              <div className="ticket-stepper">
                <button type="button" aria-label="Remove one ticket" onClick={() => setTickets((count) => Math.max(1, count - 1))}>−</button>
                <input type="number" min={1} max={Math.max(1, event.seatsAvailable)} value={tickets} onChange={(e) => setTickets(Math.max(1, Math.min(event.seatsAvailable, Number(e.target.value) || 1)))} />
                <button type="button" aria-label="Add one ticket" onClick={() => setTickets((count) => Math.min(event.seatsAvailable, count + 1))}>+</button>
              </div>
              <small>{event.seatsAvailable} seats left</small>
            </label>
            <div className="booking-total">
              <span>Booking total</span><strong>${(event.price * tickets).toFixed(2)}</strong>
            </div>
            {error && <p className="form-error" role="alert">{error}</p>}
            <button className="button button-dark dialog-submit" disabled={submitting}>
              {submitting ? 'Booking…' : <>Book tickets <ArrowUpRight size={17} /></>}
            </button>
            <p className="booking-note"><Ticket size={13} /> Select your tickets and confirm your booking instantly.</p>
          </form>
        </div>
      </motion.section>
    </div>
  );
}

function AssistantMark({ compact = false }: { compact?: boolean }) {
  return (
    <span className={`assistant-mark${compact ? ' assistant-mark-compact' : ''}`} aria-hidden="true">
      <Ticket size={compact ? 17 : 20} />
      <Sparkles className="assistant-mark-spark" size={compact ? 10 : 12} />
    </span>
  );
}

interface AssistantTurn extends AssistantChatMessage {
  events?: EventItem[];
  bookingProposal?: AssistantBookingProposal | null;
}

function AssistantWidget({
  onBooked,
  onSelectEvent,
  notify
}: {
  onBooked: () => void;
  onSelectEvent: (event: EventItem) => void;
  notify: (message: string, kind?: Notice['kind']) => void;
}) {
  const { session } = useAuth();
  const [open, setOpen] = useState(false);
  const [turns, setTurns] = useState<AssistantTurn[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [bookingId, setBookingId] = useState<string | null>(null);
  const [error, setError] = useState('');

  async function sendMessage(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const content = draft.trim();
    if (!session || !content || sending) return;

    const nextTurns: AssistantTurn[] = [...turns, { role: 'user', content }];
    setTurns(nextTurns);
    setDraft('');
    setSending(true);
    setError('');
    try {
      const response = await api.assistantChat(
        session.token,
        nextTurns.slice(-4).map(({ role, content: message }) => ({ role, content: message }))
      );
      setTurns([...nextTurns, {
        role: 'assistant',
        content: response.reply,
        events: response.events,
        bookingProposal: response.bookingProposal
      }]);
    } catch (caught) {
      setTurns(nextTurns);
      setError(caught instanceof ApiError
        ? caught.message
        : 'The assistant could not respond. Please try again.');
    } finally {
      setSending(false);
    }
  }

  async function confirmBooking(proposal: AssistantBookingProposal): Promise<void> {
    if (!session || bookingId) return;
    setBookingId(proposal.eventId);
    setError('');
    try {
      await api.book(session.token, proposal.eventId, proposal.tickets);
      setTurns((current) => [
        ...current.map((turn) =>
          turn.bookingProposal?.eventId === proposal.eventId
            ? { ...turn, bookingProposal: null }
            : turn
        ),
        {
          role: 'assistant',
          content: `Your booking for ${proposal.tickets} ${proposal.tickets === 1 ? 'ticket' : 'tickets'} to ${proposal.eventName} is confirmed.`
        }
      ]);
      notify(`${proposal.tickets} ${proposal.tickets === 1 ? 'ticket' : 'tickets'} booked for ${proposal.eventName}.`);
      onBooked();
    } catch (caught) {
      setError(caught instanceof ApiError
        ? caught.message
        : 'Booking failed. Please try again.');
    } finally {
      setBookingId(null);
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>): void {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      event.currentTarget.form?.requestSubmit();
    }
  }

  return (
    <div className="assistant-widget">
      {open && (
        <section className="assistant-panel" aria-label="Gather event assistant">
          <header className="assistant-header">
            <AssistantMark compact />
            <div className="assistant-brand-copy">
              <span>GATHER GUIDE</span>
              <strong>Find your next good story</strong>
            </div>
            <button type="button" className="assistant-close" aria-label="Close assistant" onClick={() => setOpen(false)}><X size={17} /></button>
          </header>
          <div className="assistant-messages" aria-live="polite">
            {!turns.length && (
              <div className="assistant-welcome">
                <span className="assistant-welcome-label"><Sparkles size={12} /> YOUR NIGHT, YOUR WAY</span>
                <h3>What sounds like<br />your kind of night?</h3>
                <p>Tell me what you love. I’ll find real upcoming events that fit.</p>
                <div className="assistant-prompts">
                  {['Live music under $50', 'Theatre this month', 'Find a sports event'].map((prompt) => (
                    <button type="button" key={prompt} onClick={() => setDraft(prompt)}>{prompt}</button>
                  ))}
                </div>
              </div>
            )}
            {turns.map((turn, index) => (
              <div className={`assistant-turn assistant-turn-${turn.role}`} key={`${index}-${turn.role}`}>
                {turn.role === 'assistant' && <AssistantMark compact />}
                <div className="assistant-turn-content">
                  <p>{turn.content}</p>
                  {turn.events?.length ? (
                    <div className="assistant-results">
                      {turn.events.map((event) => (
                        <article key={event.id}>
                          <strong>{event.name}</strong>
                          <span>{event.venue} · {new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' }).format(new Date(event.startAt))}</span>
                          <small>${event.price.toFixed(2)} / ticket · {event.seatsAvailable} seats left</small>
                          <button
                            type="button"
                            className="assistant-result-action"
                            disabled={event.isSoldOut || event.isPast}
                            onClick={() => onSelectEvent(event)}
                          >
                            {event.isSoldOut ? 'Sold out' : event.isPast ? 'Event started' : 'Review & book'}
                          </button>
                        </article>
                      ))}
                    </div>
                  ) : null}
                  {turn.bookingProposal && (
                    <div className="assistant-proposal">
                      <span>Booking proposal</span>
                      <strong>{turn.bookingProposal.tickets} {turn.bookingProposal.tickets === 1 ? 'ticket' : 'tickets'} · {turn.bookingProposal.eventName}</strong>
                      <small>Total ${turn.bookingProposal.totalPrice.toFixed(2)} · confirm to book now</small>
                      <button
                        type="button"
                        className="button button-dark"
                        disabled={bookingId !== null}
                        onClick={() => void confirmBooking(turn.bookingProposal!)}
                      >
                        {bookingId === turn.bookingProposal.eventId ? 'Booking…' : 'Confirm booking'}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
            {sending && <p className="assistant-thinking">Finding the right events…</p>}
          </div>
          {error && <p className="assistant-error" role="alert">{error}</p>}
          <form className="assistant-compose" onSubmit={(event) => void sendMessage(event)}>
            <textarea
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask about events…"
              maxLength={1200}
              rows={2}
              aria-label="Message the event assistant"
            />
            <button type="submit" aria-label="Send message" disabled={sending || !draft.trim()}><Send size={17} /></button>
          </form>
          <p className="assistant-privacy">Sent to Gemini. Free-tier prompts may help improve Google products; don’t include sensitive information.</p>
        </section>
      )}
      <button
        type="button"
        className="assistant-launcher"
        aria-expanded={open}
        onClick={() => setOpen((visible) => !visible)}
      >
        <AssistantMark compact />
        <span className="assistant-launch-copy">
          <strong>{open ? 'Close assistant' : 'Ask Gather'}</strong>
          {!open && <small>Find something great</small>}
        </span>
        {open ? <X size={17} /> : <ArrowUpRight size={17} />}
      </button>
    </div>
  );
}

export function EventsPage({ notify }: { notify: (message: string, kind?: Notice['kind']) => void }) {
  const { session } = useAuth();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [total, setTotal] = useState(0);
  const [category, setCategory] = useState<EventCategory | ''>('');
  const [searchText, setSearchText] = useState('');
  const [venue, setVenue] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);

  async function loadEvents(search = false, selectedCategory = category): Promise<void> {
    if (!session) return;
    setLoading(true);
    setError('');
    try {
      if (!search && !selectedCategory && !searchText && !venue && !from && !to && !minPrice && !maxPrice) {
        const result = await api.listEvents(session.token);
        setEvents(result.items);
        setTotal(result.total);
        return;
      }
      const params = new URLSearchParams({ page: '1', limit: '100' });
      if (searchText.trim()) params.set('name', searchText.trim());
      if (venue.trim()) params.set('venue', venue.trim());
      if (selectedCategory) params.set('category', selectedCategory);
      if (from) params.set('from', new Date(`${from}T00:00:00`).toISOString());
      if (to) params.set('to', new Date(`${to}T23:59:59`).toISOString());
      if (minPrice) params.set('minPrice', minPrice);
      if (maxPrice) params.set('maxPrice', maxPrice);
      const result = await api.searchEvents(session.token, params);
      setEvents(result.items);
      setTotal(result.total);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Could not load events. Check your connection and try again.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadEvents();
  }, [session?.token]);

  function submitSearch(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    void loadEvents(true);
  }

  function clearFilters(): void {
    setCategory('');
    setSearchText('');
    setVenue('');
    setFrom('');
    setTo('');
    setMinPrice('');
    setMaxPrice('');
    if (!session) return;
    setLoading(true);
    setError('');
    void api
      .listEvents(session.token)
      .then((result) => {
        setEvents(result.items);
        setTotal(result.total);
      })
      .catch((caught: unknown) => {
        setError(caught instanceof ApiError ? caught.message : 'Could not load events. Check your connection and try again.');
      })
      .finally(() => setLoading(false));
  }

  const featured = events[0];
  return (
    <section className="discover-page">
      {featured && !category && !searchText && (
        <motion.div
          className="featured-banner"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
        >
          <div className="featured-copy">
              <span className="featured-kicker"><Sparkles size={14} /> THE GATHER EDIT</span>
              <h2>Go where the<br />good stories <em>happen.</em></h2>
              <p>Music, ideas and nights out worth remembering. Find your next one.</p>
            <button className="button button-lime" onClick={() => setSelectedEvent(featured)}>
                This week&apos;s pick <ArrowUpRight size={16} />
            </button>
          </div>
          <div className="featured-art"><EventArt event={featured} featured /></div>
          <div className="featured-index"><span>01</span><span className="featured-index-line" /><span>CURATED MOMENTS</span></div>
        </motion.div>
      )}

      <div className="section-title-row">
        <div>
          <p className="eyebrow">THE GOOD STUFF</p>
          <h2>What&apos;s happening</h2>
        </div>
        <span className="result-count">{total} {total === 1 ? 'event' : 'events'} to explore <ArrowDownRight size={15} /></span>
      </div>

      <form className="search-panel" onSubmit={submitSearch}>
        <label className="search-input-wrap">
          <Search size={19} />
          <input value={searchText} onChange={(e) => setSearchText(e.target.value)} placeholder="Search event name…" aria-label="Search event names" />
          {searchText && <button className="clear-search" type="button" onClick={() => setSearchText('')} aria-label="Clear search"><X size={15} /></button>}
        </label>
        <div className="search-divider" />
        <label className="search-filter">
          <span>When</span>
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="From date" />
        </label>
        <label className="search-filter search-filter-price">
          <span>Budget</span>
          <input type="number" min="0" step="0.01" value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} placeholder="Max $" aria-label="Maximum ticket price" />
        </label>
        <button className="button button-dark search-button"><Search size={16} /><span>Find events</span></button>
      </form>

      <div className="category-row">
        <div className="category-tabs" role="tablist" aria-label="Filter by category">
          {categories.map((item) => {
            const Icon = item.icon;
            return (
              <button
                type="button"
                role="tab"
                aria-selected={category === item.value}
                className={`category-tab${category === item.value ? ' selected' : ''}`}
                key={item.label}
                onClick={() => {
                  setCategory(item.value);
                  void loadEvents(true, item.value);
                }}
              >
                <Icon size={15} /> {item.label}
              </button>
            );
          })}
        </div>
        <button className="advanced-toggle" type="button" aria-expanded={showAdvanced} onClick={() => setShowAdvanced((open) => !open)}>
          More filters <ChevronDown size={15} />
        </button>
      </div>
      <div className={`advanced-filters${showAdvanced ? ' filters-open' : ''}`} id="advanced-filters">
        <label className="field"><span>Venue</span><input value={venue} onChange={(e) => setVenue(e.target.value)} placeholder="Venue name" /></label>
        <label className="field"><span>Until</span><input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label>
        <label className="field"><span>Minimum price</span><input type="number" min="0" step="0.01" value={minPrice} onChange={(e) => setMinPrice(e.target.value)} placeholder="$0" /></label>
        <button className="button button-outline" onClick={() => void loadEvents(true)}>Apply filters</button>
        <button className="text-button" onClick={clearFilters}>Clear all</button>
      </div>

      {error && <div className="inline-error" role="alert">{error}<button onClick={() => void loadEvents(true)}>Try again</button></div>}
      {loading ? (
        <div className="loading-grid" aria-label="Loading events">
          {[0, 1, 2].map((item) => <div className="skeleton-card" key={item}><div /><span /><span /></div>)}
        </div>
      ) : events.length ? (
        <motion.div className="event-grid" layout>
          <AnimatePresence mode="popLayout">
            {events.map((event) => <EventCard key={event.id} event={event} onBook={setSelectedEvent} />)}
          </AnimatePresence>
        </motion.div>
      ) : !error ? (
        <div className="empty-state">
          <div className="empty-icon"><Search size={23} /></div>
          <p className="eyebrow">NOTHING ON THE CALENDAR</p>
          <h3>No events found just yet.</h3>
          <p>Try a different search or clear your filters. The good stuff is out there.</p>
          <button className="button button-outline" onClick={clearFilters}>Clear filters</button>
        </div>
      ) : null}

      <AnimatePresence>
        {selectedEvent && (
          <BookingDialog
            event={selectedEvent}
            close={() => setSelectedEvent(null)}
            onBooked={() => {
              setSelectedEvent(null);
              void loadEvents(true);
            }}
            notify={notify}
          />
        )}
      </AnimatePresence>
      <AssistantWidget
        notify={notify}
        onSelectEvent={setSelectedEvent}
        onBooked={() => {
          void loadEvents(true);
        }}
      />
    </section>
  );
}
