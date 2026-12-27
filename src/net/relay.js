// Address of the relay (relay/ folder, on Cloudflare), 'wss://...'.
// Empty: players connect directly through PeerJS.
const URL_ = 'wss://tramontane-relais.lolo-jeux-67.workers.dev';
export const relayUrl = () => window.__relay ?? URL_;

class Emitter { constructor() { this.h = {}; } on(k, f) { (this.h[k] ||= []).push(f); } emit(k, v) { for (const f of this.h[k] || []) f(v); } }
class Link extends Emitter { // one player, seen from the other side
  constructor(p, id) { super(); this.p = p; this.id = id; this.open = false; }
  send(m) { if (this.open) this.p.raw((this.id ? this.id + '\n' : '') + JSON.stringify(m)); }
  close() { if (this.gone) return; if (this.id) this.p.raw('-' + this.id); else this.p.ws?.close(); this.end(); }
  end() { if (this.gone) return; this.gone = true; this.open = false; this.emit('close'); }
}
// Same small surface as a PeerJS Peer, as used by net.js.
export class RelayPeer extends Emitter {
  constructor(code) { super(); this.code = code; this.host = !!code; this.links = new Map(); this.token = crypto.randomUUID(); this.open = this.destroyed = this.disconnected = false; if (code) this.dial(); else setTimeout(() => { this.open = true; this.emit('open'); }, 0); }
  raw(s) { if (this.ws?.readyState === 1) this.ws.send(s); }
  broadcast(m) { this.raw('*\n' + JSON.stringify(m)); }
  dial() {
    const ws = this.ws = new WebSocket(`${relayUrl()}/v1/${this.code}${this.host ? '?host=' + this.token : ''}`), mine = () => ws === this.ws && !this.destroyed;
    ws.onmessage = (e) => { if (mine()) this.host ? this.asHost(e.data) : this.asGuest(e.data); };
    ws.onclose = (e) => { if (!mine()) return; const l = this.link; this.ws = null; if (this.host) { this.open = false; this.disconnected = true; } this.emit('error', { type: e.code === 4004 ? 'peer-unavailable' : e.code === 4001 ? 'unavailable-id' : 'network' }); l?.end(); };
  }
  asHost(d) {
    const c = d[0], id = d.slice(1), add = (i) => { const l = new Link(this, i); l.open = true; this.links.set(i, l); this.emit('connection', l); };
    if (c === '=') { const here = id ? id.split(',') : []; for (const [k, l] of this.links) if (!here.includes(k)) { this.links.delete(k); l.end(); } this.open = true; this.disconnected = false; for (const k of here) if (!this.links.has(k)) add(k); this.emit('open'); }
    else if (c === '+') add(id); else if (c === '-') { const l = this.links.get(id); this.links.delete(id); l?.end(); }
    else { const i = d.indexOf('\n'), l = this.links.get(d.slice(0, i)); if (l && !l.gone) l.emit('data', parse(d.slice(i + 1))); }
  }
  asGuest(d) { const l = this.link; if (!l || l.gone) return; if (d === '+') { l.open = true; l.emit('open'); } else l.emit('data', parse(d)); }
  connect(id) { const old = this.ws; this.ws = null; old?.close(); this.code = id; this.link = new Link(this, ''); this.dial(); return this.link; }
  disconnect() { const w = this.ws; this.ws = null; w?.close(); this.open = false; this.disconnected = true; }
  reconnect() { this.disconnected = false; if (this.host) this.dial(); else this.open = true; }
  destroy() { if (this.destroyed) return; if (this.host) this.raw('x'); this.destroyed = true; this.ws?.close(); for (const l of this.links.values()) l.end(); this.link?.end(); }
}
const parse = (s) => { try { return JSON.parse(s); } catch { return null; } };
