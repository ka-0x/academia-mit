import type { APIRoute } from 'astro';
import { getNotifications } from '../lib/notifications';

export const GET: APIRoute = async () => {
  const data = await getNotifications();
  return new Response(JSON.stringify(data), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
};
