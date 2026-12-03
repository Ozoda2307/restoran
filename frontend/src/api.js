const TOKEN_KEY = 'restoran_token';
const API_BASE = 'https://restoran-iko9.onrender.com';

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (t) => (t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY));

export async function api(path, { method = 'GET', body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  
  // To'g'ridan-to'g'ri Render backend manziliga so'rov yuborish
  const res = await fetch(`${API_BASE}/api${path}`, { 
    method, 
    headers, 
    body: body ? JSON.stringify(body) : undefined 
  });
  
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && token) { setToken(null); window.location.href = '/login'; }
    throw new Error(data.error || 'Xatolik yuz berdi');
  }
  return data;
}