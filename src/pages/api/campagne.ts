export const prerender = false;
// Campagne de promotion en cours, pour le bandeau et le ruban des pages publiques (pré-rendues). 204 s'il n'y en a pas.
// ?apercu : la prochaine campagne même avant sa date, pour la relire ; jamais mise en cache.
import type { APIRoute } from 'astro';
import { publicCampaign } from '../../lib/server/campagnes.ts';
import { log } from '../../lib/server/log.ts';

export const GET: APIRoute = async ({ url }) => {
  const preview = url.searchParams.has('apercu');
  const headers = { 'Cache-Control': preview ? 'no-store' : 'public, max-age=300' };
  try {
    const c = await publicCampaign(preview);
    return c ? Response.json(c, { headers }) : new Response(null, { status: 204, headers });
  } catch (e) {
    log('campaign_read_failed', { error: String(e) });
    return new Response(null, { status: 204 });
  }
};
