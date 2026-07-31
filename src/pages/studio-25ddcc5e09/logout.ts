/**
 * Déconnexion de l'admin — efface le cookie de session puis redirige vers le
 * formulaire de login. Accessible en GET (bookmarkable) : <ADMIN_BASE>/logout.
 */
import type { APIRoute } from 'astro'
import { ADMIN_BASE, SESSION_COOKIE } from '../../lib/admin-auth'

export const prerender = false

export const GET: APIRoute = ({ cookies }) => {
  cookies.delete(SESSION_COOKIE, { path: ADMIN_BASE })
  return new Response(null, {
    status: 303,
    headers: { Location: ADMIN_BASE, 'Cache-Control': 'no-store' },
  })
}

export const POST = GET
