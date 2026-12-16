import { fetchPublishedEventBySlug } from '@/lib/cmsEvents';
import { eventCalendar } from '@/lib/events/calendar';

export async function GET(_request: Request, context: { params: Promise<{ slug: string }> }) {
  const { slug } = await context.params;
  const event = await fetchPublishedEventBySlug(slug);
  const calendar = event && eventCalendar(event, slug);
  if (!calendar)
    return new Response('Calendar unavailable. Check the latest event dates.', {
      status: 404,
      headers: { 'Cache-Control': 'no-store' },
    });
  return new Response(calendar, {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': 'attachment; filename="kisaan-mela.ics"',
      'Cache-Control': 'no-store',
    },
  });
}
