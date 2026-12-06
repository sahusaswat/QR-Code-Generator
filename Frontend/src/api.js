const JSON_HEADERS = { 'Content-Type': 'application/json' };

async function handle(res) {
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || `Request failed (${res.status})`);
  return data;
}

export async function createQr(payload) {
  return handle(await fetch('/api/qr', { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify(payload) }));
}

export async function previewQr(style) {
  return handle(
    await fetch('/api/qr/preview', { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify({ style }) })
  );
}

export async function fetchQrBlobUrl(id, format) {
  const res = await fetch(`/api/qr/${id}/image?format=${format}&download=1`);
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.message || 'Download failed.');
  }
  const blob = await res.blob();
  return URL.createObjectURL(blob);
}

export function trackVisit() {
  try {
    let vid = localStorage.getItem('qrfly_vid');
    if (!vid) {
      vid = crypto.randomUUID();
      localStorage.setItem('qrfly_vid', vid);
    }
    fetch('/api/visit', { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify({ visitorId: vid }) }).catch(() => {});
  } catch {
    /* tracking is best-effort */
  }
}

/* ---------- Admin ---------- */

export async function adminStatus() {
  return handle(await fetch('/api/admin/status'));
}

export async function adminRegister(username, password) {
  return handle(
    await fetch('/api/admin/register', {
      method: 'POST',
      headers: JSON_HEADERS,
      body: JSON.stringify({ username, password }),
    })
  );
}

export async function adminLogin(username, password) {
  return handle(
    await fetch('/api/admin/login', {
      method: 'POST',
      headers: JSON_HEADERS,
      body: JSON.stringify({ username, password }),
    })
  );
}

export async function adminStats(token) {
  return handle(
    await fetch('/api/admin/stats', { headers: { Authorization: `Bearer ${token}` } })
  );
}
