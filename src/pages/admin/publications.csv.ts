export const prerender = false;
// Export « Réservations par publication » pour le Hook Board : tout l'historique, admin seulement, sans donnée personnelle.
import type { APIRoute } from 'astro';
import { adminId } from '../../lib/server/admin.ts';
import { publications } from '../../lib/server/metrics.ts';
import { publicationsCsv } from '../../lib/server/origine.ts';
import { todayBrussels } from '../../lib/server/pricing.ts';

export const GET: APIRoute = async ({ locals }) => {
  if (!adminId(locals)) return new Response(null, { status: 404 });
  return new Response(publicationsCsv(await publications(null)), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="reservations-par-publication-${todayBrussels()}.csv"`,
      'Cache-Control': 'no-store',
    },
  });
};
