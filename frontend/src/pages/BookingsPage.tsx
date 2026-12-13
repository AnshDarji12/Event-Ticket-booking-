import { motion } from 'framer-motion';
import { CalendarDays, Check, Clock3, MapPin, Ticket, XCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api, ApiError, type BookingItem } from '../api/client';
import { useAuth } from '../context/AuthContext';
import type { Notice } from '../App';

function dateParts(value: string): { day: string; month: string; weekday: string; time: string } {
  const date = new Date(value);
  return {
    day: new Intl.DateTimeFormat('en', { day: '2-digit' }).format(date),
    month: new Intl.DateTimeFormat('en', { month: 'short' }).format(date).toUpperCase(),
    weekday: new Intl.DateTimeFormat('en', { weekday: 'long', month: 'long', day: 'numeric' }).format(date),
    time: new Intl.DateTimeFormat('en', { hour: 'numeric', minute: '2-digit' }).format(date)
  };
}

export function BookingsPage({ notify }: { notify: (message: string, kind?: Notice['kind']) => void }) {
  const { session } = useAuth();
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [cancellingId, setCancellingId] = useState('');

  async function loadBookings(): Promise<void> {
    if (!session) return;
    setLoading(true);
    setError('');
    try {
      const result = await api.myBookings(session.token);
      setBookings(result.items);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Could not load your tickets.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadBookings();
  }, [session?.token]);

  async function cancel(booking: BookingItem): Promise<void> {
    if (!session || !window.confirm(`Cancel your booking for ${booking.event.name}?`)) return;
    setCancellingId(booking.id);
    try {
      await api.cancelBooking(session.token, booking.id);
      notify('Booking cancelled. Seats have been returned.');
      await loadBookings();
    } catch (caught) {
      notify(caught instanceof ApiError ? caught.message : 'Could not cancel this booking.', 'error');
    } finally {
      setCancellingId('');
    }
  }

  const upcoming = bookings.filter((booking) => booking.status === 'CONFIRMED' && new Date(booking.event.startAt).getTime() > Date.now());
  const past = bookings.filter((booking) => booking.status === 'CANCELLED' || (booking.status === 'CONFIRMED' && new Date(booking.event.startAt).getTime() <= Date.now()));

  return (
    <section className="bookings-page">
      <div className="bookings-intro">
        <div className="booking-summary-icon"><Ticket size={22} /></div>
        <div><p className="eyebrow">YOUR GATHER PASS</p><h2>Every ticket tells a story.</h2></div>
        <div className="booking-summary-count"><strong>{upcoming.length.toString().padStart(2, '0')}</strong><span>UPCOMING</span></div>
      </div>

      {error && <div className="inline-error" role="alert">{error}<button onClick={() => void loadBookings()}>Try again</button></div>}
      {loading ? (
        <div className="booking-skeleton"><div /><div /></div>
      ) : bookings.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon"><Ticket size={23} /></div>
          <p className="eyebrow">YOUR NEXT CHAPTER</p>
          <h3>No tickets booked yet.</h3>
          <p>Find an event that feels like you and make a night of it.</p>
          <a className="button button-dark" href="/">Explore events</a>
        </div>
      ) : (
        <>
          {upcoming.length > 0 && (
            <section className="ticket-list-section">
              <div className="section-title-row section-title-small"><div><p className="eyebrow">COMING UP</p><h2>On the horizon</h2></div><span className="result-count">{upcoming.length} {upcoming.length === 1 ? 'booking' : 'bookings'}</span></div>
              <div className="ticket-list">
                {upcoming.map((booking, index) => {
                  const date = dateParts(booking.event.startAt);
                  return (
                    <motion.article className="ticket-card" key={booking.id} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.06 }}>
                      <div className="ticket-date"><span>{date.month}</span><strong>{date.day}</strong><span>{date.time}</span></div>
                      <div className="ticket-main">
                        <div className="ticket-heading"><span className="event-code">{booking.event.eventCode}</span><span className="status-pill status-confirmed"><Check size={12} /> CONFIRMED</span></div>
                        <h3>{booking.event.name}</h3>
                        <p><MapPin size={14} /> {booking.event.venue} <span className="meta-dot">·</span> <Ticket size={14} /> {booking.tickets} {booking.tickets === 1 ? 'ticket' : 'tickets'}</p>
                        <div className="ticket-details"><span><CalendarDays size={13} /> {date.weekday}</span><span><Clock3 size={13} /> Booked {new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' }).format(new Date(booking.bookedAt))}</span></div>
                      </div>
                      <div className="ticket-side"><strong>${booking.totalPrice.toFixed(2)}</strong><span>BOOKING TOTAL</span><button className="text-button cancel-button" onClick={() => void cancel(booking)} disabled={cancellingId === booking.id}>{cancellingId === booking.id ? 'Cancelling…' : 'Cancel booking'}</button></div>
                    </motion.article>
                  );
                })}
              </div>
            </section>
          )}
          {past.length > 0 && (
            <section className="ticket-list-section past-section">
              <div className="section-title-row section-title-small"><div><p className="eyebrow">THE ARCHIVE</p><h2>Good times, remembered</h2></div></div>
              <div className="past-list">
                {past.map((booking) => {
                  const date = dateParts(booking.event.startAt);
                  const cancelled = booking.status === 'CANCELLED';
                  return (
                    <article className="past-ticket" key={booking.id}>
                      <div className="past-date"><span>{date.month}</span><strong>{date.day}</strong></div>
                      <div className="past-info"><h3>{booking.event.name}</h3><span><MapPin size={13} /> {booking.event.venue}</span></div>
                      <span className={`status-pill ${cancelled ? 'status-cancelled' : 'status-past'}`}>{cancelled ? <><XCircle size={12} /> CANCELLED</> : 'ATTENDED'}</span>
                    </article>
                  );
                })}
              </div>
            </section>
          )}
        </>
      )}
    </section>
  );
}
