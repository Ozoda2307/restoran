import { useEffect, useState } from 'react';
import { api } from '../api';
import { PublicBar, money } from '../components/ui.jsx';

// Mijoz uchun: login-parolsiz oddiy menyu
export default function PublicMenu() {
  const [cats, setCats] = useState([]);
  const [active, setActive] = useState('all');
  const [q, setQ] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => { api('/public/menu').then(setCats).catch((e) => setErr(e.message)); }, []);

  const shown = cats
    .filter((c) => active === 'all' || String(c.id) === active)
    .map((c) => ({ ...c, items: c.items.filter((i) => i.name.toLowerCase().includes(q.toLowerCase())) }))
    .filter((c) => c.items.length);

  return (
    <div className="public">
      <PublicBar />
      <section className="pub-hero">
        <h1>Bizning menyu</h1>
        <p>Buyurtmani ofitsiantga ayting. Holatini «Buyurtma holati» bo'limida kod orqali kuzatishingiz mumkin.</p>
        <input className="search" placeholder="Taom nomi bo'yicha qidirish" value={q} onChange={(e) => setQ(e.target.value)} />
      </section>
      <div className="chips">
        <button className={active === 'all' ? 'active' : ''} onClick={() => setActive('all')}>Hammasi</button>
        {cats.map((c) => (
          <button key={c.id} className={active === String(c.id) ? 'active' : ''} onClick={() => setActive(String(c.id))}>{c.name}</button>
        ))}
      </div>
      {err && <div className="alert err">{err}</div>}
      <div className="menu-wrap">
        {shown.map((c) => (
          <section key={c.id}>
            <h2 className="cat-title">{c.name}</h2>
            <ul className="menu-list">
              {c.items.map((i) => (
                <li key={i.id} className={i.is_available ? '' : 'off'}>
                  <div>
                    <strong>{i.name}</strong>
                    <p>{i.description}</p>
                    <small>{i.is_available ? `~${i.prep_minutes} daqiqa` : 'Hozir mavjud emas'}</small>
                  </div>
                  <span className="price">{money(i.price)}</span>
                </li>
              ))}
            </ul>
          </section>
        ))}
        {!shown.length && !err && <p className="muted">Hech narsa topilmadi.</p>}
      </div>
    </div>
  );
}
