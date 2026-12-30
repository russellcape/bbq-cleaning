import type { CustomerRequest } from './api.ts';

const startOf = (request: CustomerRequest) => request.booking?.startsAt ?? '';

export function groupRequests(requests: CustomerRequest[], now = new Date()) {
  const pending: CustomerRequest[] = [];
  const written: CustomerRequest[] = [];
  const upcoming: CustomerRequest[] = [];
  const closed: CustomerRequest[] = [];

  for (const request of requests) {
    const { booking } = request;
    const isOver = booking !== null && new Date(booking.endsAt) <= now;
    if (!booking) (request.handledAt ? closed : written).push(request);
    else if (booking.status === 'pending' && !isOver) pending.push(request);
    else if (booking.status === 'confirmed' && !isOver) upcoming.push(request);
    else closed.push(request);
  }

  const soonestFirst = (a: CustomerRequest, b: CustomerRequest) =>
    startOf(a).localeCompare(startOf(b));
  const oldestFirst = (a: CustomerRequest, b: CustomerRequest) =>
    a.createdAt.localeCompare(b.createdAt);
  // When it took place, was handled, or came in.
  const closedAt = (r: CustomerRequest) => r.booking?.startsAt ?? r.handledAt ?? r.createdAt;

  return {
    attention: [...pending.sort(soonestFirst), ...written.sort(oldestFirst)],
    upcoming: upcoming.sort(soonestFirst),
    closed: closed.sort((a, b) => closedAt(b).localeCompare(closedAt(a))),
  };
}

export function statusOf({ booking, handledAt }: CustomerRequest, now = new Date()) {
  if (!booking) return handledAt ? 'Handled' : 'Written request';
  const isOver = new Date(booking.endsAt) <= now;
  switch (booking.status) {
    case 'pending':
      return isOver ? 'Never confirmed' : 'Waiting for you';
    case 'confirmed':
      return isOver ? 'Done' : 'Confirmed';
    case 'declined':
      return 'Declined';
    case 'cancelled':
      return 'Cancelled';
  }
}
