// Only carry a canonical, role-specific booking route through authentication.
export function bookingReturn(url: string, role?: string): string | null {
  const [path, query] = url.split(/[?#]/, 2);
  const portal = path.split('/')[1];
  if (!['shipper', 'truck-owner', 'transporter'].includes(portal) || (role && role !== portal)) return null;
  const list = '/' + portal + (portal === 'transporter' ? '/requests' : '/bookings');
  if (path !== list) return null;
  const ids = new URLSearchParams(query).getAll('booking');
  if (!ids.length) return list;
  return ids.length === 1 && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(ids[0])
    ? list + '?booking=' + ids[0] : null;
}

export function expiredBookingReturn(current: string, request: string): string | null {
  const match = request.match(/\/marketplace-bookings\/([a-f0-9-]+)\/token-orders(?:\/|$)/i);
  if (match) {
    const portal = current.split('/')[1];
    const list = portal === 'transporter' ? 'requests' : 'bookings';
    return bookingReturn('/' + portal + '/' + list + '?booking=' + match[1]);
  }
  return bookingReturn(current);
}
