import { RenderMode, ServerRoute } from '@angular/ssr';

// Public pages include live CMS content and announcements. Render each request.
export const serverRoutes: ServerRoute[] = [
  { path: '', renderMode: RenderMode.Server, headers: { 'Cache-Control': 'no-store' } },
  { path: 'about', renderMode: RenderMode.Server, headers: { 'Cache-Control': 'no-store' } },
  { path: 'pricing', renderMode: RenderMode.Server, headers: { 'Cache-Control': 'no-store' } },
  { path: 'contact', renderMode: RenderMode.Server, headers: { 'Cache-Control': 'no-store' } },
  { path: 'blog', renderMode: RenderMode.Server, headers: { 'Cache-Control': 'no-store' } },
  { path: 'blog-post', renderMode: RenderMode.Server, headers: { 'Cache-Control': 'no-store' } },
  { path: 'careers', renderMode: RenderMode.Server, headers: { 'Cache-Control': 'no-store' } },
  { path: 'help-center', renderMode: RenderMode.Server, headers: { 'Cache-Control': 'no-store' } },
  { path: 'privacy-policy', renderMode: RenderMode.Server, headers: { 'Cache-Control': 'no-store' } },
  { path: 'terms-conditions', renderMode: RenderMode.Server, headers: { 'Cache-Control': 'no-store' } },
  { path: 'refund-policy', renderMode: RenderMode.Server, headers: { 'Cache-Control': 'no-store' } },

  { path: 'auth/**', renderMode: RenderMode.Client },
  { path: 'admin/**', renderMode: RenderMode.Client },
  { path: 'shipper/**', renderMode: RenderMode.Client },
  { path: 'transporter/**', renderMode: RenderMode.Client },
  { path: 'truck-owner/**', renderMode: RenderMode.Client },
  { path: 'driver/**', renderMode: RenderMode.Client },
  { path: 'company/**', renderMode: RenderMode.Client },

  { path: '**', renderMode: RenderMode.Client },
];
