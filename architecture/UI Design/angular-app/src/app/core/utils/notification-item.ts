import { AppNotification } from '../models/communication.model';
import { ApiNotification } from '../api/api-notifications.service';
const renewalDocuments: Record<string,string> = {
  licence:'ड्राइविंग लाइसेंस', rc:'पंजीकरण', insurance:'बीमा', fitness:'फिटनेस', permit:'परमिट', puc:'पीयूसी'
};

export function notificationText(n: AppNotification, lang: string, field: 'title' | 'message'): string {
  const data = n.data;
  if (lang !== 'hi' || data?.['event_type'] !== 'fleet_renewal') return n[field];
  const expired = data['stage'] === 'expired';
  if (field === 'title') return expired ? 'दस्तावेज़ की वैधता समाप्त' : 'दस्तावेज़ का नवीनीकरण करें';
  const keys = data['documents'], label = data['asset_label'], date = data['valid_until'];
  if (!Array.isArray(keys) || !keys.length || !keys.every(k => typeof k === 'string' && Object.hasOwn(renewalDocuments,k))
      || typeof label !== 'string' || typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return n.message;
  const when = date.split('-').reverse().join('/');
  return label + ' — ' + keys.map(k => renewalDocuments[k]).join(', ') + ' · ' + when +
    (expired ? ' को वैधता समाप्त हुई।' : ' तक मान्य।') + ' दस्तावेज़ की जाँच करें और नवीनीकरण कराएँ।';
}

export function notificationItem(n: ApiNotification): AppNotification {
  const allowed: AppNotification['category'][] = ['Booking','Payment','Trip','Document','System'];
  return { id: n.id, category: allowed.includes(n.category as AppNotification['category']) ? n.category as AppNotification['category'] : 'System',
    title: n.title, message: n.message, timestamp: n.created_at || '', read: !!n.read_at, data: n.data, actionUrl: n.action_url };
}
