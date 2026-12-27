// Tramontane relay: passes messages between the host of a room and its guests when
// phones cannot reach each other directly. One Durable Object per room, nothing stored.
// Host frames: "<guest>\n<data>" or "*\n<data>" to send, "-<guest>" to dismiss, "x" to close.
// Host receives "=a,b" (who is here), "+a", "-a" and "<guest>\n<data>". Guests see raw data.
import { DurableObject } from 'cloudflare:workers';
const MAX_GUESTS = 10, MAX_SIZE = 16384;

export default {
  async fetch(req, env) {
    const u = new URL(req.url), m = u.pathname.match(/^\/v1\/([A-Z0-9]{5})$/);
    if (!m) return new Response('Relais Tramontane : en service.\n', { status: u.pathname === '/' ? 200 : 404, headers: { 'content-type': 'text/plain; charset=utf-8' } });
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('WebSocket attendu\n', { status: 426 });
    if (!env.ORIGINS.split(',').includes(req.headers.get('Origin') || '')) return new Response('Origine refusée\n', { status: 403 });
    return env.ROOMS.get(env.ROOMS.idFromName(m[1])).fetch(req);
  },
};

export class Room extends DurableObject {
  host() { return this.ctx.getWebSockets('host').find((w) => w.readyState === 1 && w.deserializeAttachment()?.live); }
  guests() { return this.ctx.getWebSockets('guest').filter((w) => w.readyState === 1); }
  async fetch(req) {
    const q = new URL(req.url).searchParams, token = q.get('host'), [client, ws] = Object.values(new WebSocketPair()), refuse = (code) => { ws.accept(); ws.close(code); return new Response(null, { status: 101, webSocket: client }); };
    const h = this.host();
    if (token) {
      if (h) { if (h.deserializeAttachment().token !== token) return refuse(4001); h.serializeAttachment({ live: false }); h.close(4002); }
      this.ctx.acceptWebSocket(ws, ['host']); ws.serializeAttachment({ live: true, token }); ws.send('=' + this.guests().map((g) => g.deserializeAttachment().id).join(','));
    } else {
      if (!h) return refuse(4004); if (this.guests().length >= MAX_GUESTS) return refuse(4003);
      const id = crypto.randomUUID().slice(0, 8); this.ctx.acceptWebSocket(ws, ['guest']); ws.serializeAttachment({ id }); ws.send('+'); h.send('+' + id);
    }
    return new Response(null, { status: 101, webSocket: client });
  }
  webSocketMessage(ws, d) {
    if (typeof d !== 'string' || d.length > MAX_SIZE) return ws.close(1009); const a = ws.deserializeAttachment();
    if (a.id) { this.host()?.send(a.id + '\n' + d); return; }
    if (!a.live) return; if (d === 'x') { for (const g of this.guests()) g.close(1000); return; }
    if (d[0] === '-') { this.guests().find((g) => g.deserializeAttachment().id === d.slice(1))?.close(1000); return; }
    const i = d.indexOf('\n'), to = d.slice(0, i), body = d.slice(i + 1); if (i < 1) return;
    for (const g of this.guests()) if (to === '*' || g.deserializeAttachment().id === to) g.send(body);
  }
  webSocketClose(ws, code) { const a = ws.deserializeAttachment(); if (a?.id) this.host()?.send('-' + a.id); else ws.serializeAttachment({ live: false }); try { ws.close(code === 1005 || code === 1006 ? 1000 : code); } catch { /* already closed */ } }
  webSocketError(ws) { this.webSocketClose(ws, 1006); }
}
