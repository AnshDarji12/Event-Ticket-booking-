export type UserRole = 'USER' | 'ADMIN';
export type EventCategory = 'CONCERT' | 'CONFERENCE' | 'SPORTS' | 'THEATRE';
export type BookingStatus = 'CONFIRMED' | 'CANCELLED';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

export interface EventItem {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  startAt: string;
  price: number;
  seatsTotal: number;
  seatsAvailable: number;
  isSoldOut: boolean;
  isPast: boolean;
}

export interface BookingItem {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  totalPrice: number;
  status: BookingStatus;
  bookedAt: string;
  cancelledAt: string | null;
  event: EventItem;
}

export interface PagedEvents {
  items: EventItem[];
  page: number;
  limit: number;
  total: number;
}

export interface AssistantChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface AssistantBookingProposal {
  eventId: string;
  eventName: string;
  tickets: number;
  totalPrice: number;
}

export interface AssistantChatResponse {
  reply: string;
  events: EventItem[];
  bookingProposal: AssistantBookingProposal | null;
}

interface ApiErrorBody {
  success?: boolean;
  error?: {
    code?: string;
    message?: string;
  };
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function request<T>(
  path: string,
  options: { token?: string; method?: string; body?: unknown } = {}
): Promise<T> {
  const headers = new Headers({ Accept: 'application/json' });
  if (options.body !== undefined) headers.set('Content-Type', 'application/json');
  if (options.token) headers.set('Authorization', `Bearer ${options.token}`);

  const response = await fetch(`/api${path}`, {
    method: options.method ?? 'GET',
    headers,
    ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {})
  });

  if (response.status === 204) return undefined as T;

  const payload = (await response.json().catch(() => null)) as
    | { success?: boolean; data?: T }
    | ApiErrorBody
    | null;
  if (!response.ok) {
    const errorPayload = payload as ApiErrorBody | null;
    throw new ApiError(
      errorPayload?.error?.message ?? `Request failed (${response.status})`,
      response.status,
      errorPayload?.error?.code
    );
  }
  if (!payload || payload.success !== true || !('data' in payload)) {
    throw new ApiError('The server returned an unexpected response.', response.status);
  }
  return payload.data as T;
}

export const api = {
  login: (email: string, password: string) =>
    request<{ user: User; token: string }>('/auth/login', {
      method: 'POST',
      body: { email, password }
    }),
  register: (name: string, email: string, password: string) =>
    request<{ user: User; token: string }>('/auth/register', {
      method: 'POST',
      body: { name, email, password }
    }),
  listEvents: (token: string) =>
    request<PagedEvents>('/events?page=1&limit=100', { token }),
  searchEvents: (token: string, query: URLSearchParams) =>
    request<PagedEvents>(`/events/search?${query.toString()}`, { token }),
  assistantChat: (token: string, messages: AssistantChatMessage[]) =>
    request<AssistantChatResponse>('/assistant/chat', {
      token,
      method: 'POST',
      body: { messages }
    }),
  book: (token: string, eventId: string, tickets: number) =>
    request<{ booking: Omit<BookingItem, 'event'>; event: EventItem }>(
      `/events/${eventId}/book`,
      { token, method: 'POST', body: { tickets } }
    ),
  myBookings: (token: string) =>
    request<{ items: BookingItem[] }>('/bookings/me', { token }),
  cancelBooking: (token: string, bookingId: string) =>
    request<{ booking: Omit<BookingItem, 'event'>; event: EventItem }>(
      `/bookings/${bookingId}/cancel`,
      { token, method: 'POST' }
    ),
  createEvent: (token: string, event: EventFormInput) =>
    request<{ event: EventItem }>('/events', { token, method: 'POST', body: event }),
  updateEvent: (token: string, eventId: string, event: EventFormInput) =>
    request<{ event: EventItem }>(`/events/${eventId}`, {
      token,
      method: 'PUT',
      body: event
    }),
  deleteEvent: (token: string, eventId: string) =>
    request<void>(`/events/${eventId}`, { token, method: 'DELETE' }),
  addSeats: (token: string, eventId: string, seats: number) =>
    request<{ event: EventItem }>(`/events/${eventId}/add-seats`, {
      token,
      method: 'POST',
      body: { seats }
    })
};

export interface EventFormInput {
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  startAt: string;
  price: number;
  seatsTotal: number;
}
