# Dasturxon — Restoran buyurtmalarini boshqarish axborot tizimi

Texnologiyalar: **React (Vite) + HTML/CSS/JavaScript** (frontend), **Node.js + Express** (backend), **SQLite** (ma'lumotlar bazasi), **JWT** (avtorizatsiya), **bcrypt** (parollarni shifrlash).

## Ishga tushirish

Node.js 18+ o'rnatilgan bo'lishi kerak.

```bash
npm run install-all        # backend va frontend paketlarini o'rnatish
```

**Variant 1 — ishlab chiqish rejimi (2 ta terminal):**
```bash
npm run dev:backend        # http://localhost:4000  (API)
npm run dev:frontend       # http://localhost:5173  (sayt)
```

**Variant 2 — bitta server (production):**
```bash
npm run build              # frontend/dist yaratiladi
npm start                  # hammasi http://localhost:4000 da
```

Birinchi ishga tushishda `backend/restoran.db` bazasi avtomatik yaratiladi va boshlang'ich ma'lumotlar (foydalanuvchilar, 18 ta taom, 12 ta stol) yoziladi.

## Boshlang'ich loginlar (keyin administrator o'zgartiradi)

| Rol | Login | Parol |
|---|---|---|
| Administrator | admin | admin123 |
| Ofitsiant | ofitsiant1 / ofitsiant2 | ofit123 |
| Oshpaz | oshpaz1 | oshpaz123 |
| Kassir | kassir1 | kassir123 |

Mijoz menyusi (`/`) va buyurtma holati (`/holat`) login-parolsiz ochiq.

## Rollar va ruxsatlar

Har bir panel alohida sahifa (`/admin`, `/waiter`, `/chef`, `/cashier`). Himoya ikki qavatli: frontendda `Guard` komponenti, backendda `allow(role)` middleware (JWT tokendan rol o'qiladi). Boshqa rol API manziliga murojaat qilsa — **403**.

| Rol | Imkoniyatlari |
|---|---|
| Mijoz (loginsiz) | Menyuni ko'rish, buyurtma kodi bilan holatni tekshirish |
| Ofitsiant | Stolni belgilash, buyurtma qabul qilish, tahrirlash, bekor qilish (oshpaz boshlamaguncha), tayyor taomni "yetkazildi" qilish |
| Oshpaz | Yangi buyurtmalar navbati, tayyorlashni boshlash, tayyor deb tasdiqlash |
| Kassir | To'lov qabul qilish (naqd/karta/o'tkazma), qaytim, chek chop etish, hisobot shakllantirish (bazaga yoziladi) |
| Administrator | Foydalanuvchi qo'shish/tahrirlash/bloklash/o'chirish, login-parol berish, menyu va stollarni boshqarish, statistika, kassir hisobotlari, barcha buyurtmalar, amallar jurnali |

## Buyurtma holatlari

`new` → `preparing` (oshpaz) → `ready` (oshpaz tasdiqlaydi) → `served` (ofitsiant) → `paid` (kassir). Bekor qilish: `cancelled`.
Stol buyurtma ochilganda band bo'ladi, to'lov yoki bekor qilishda bo'shaydi.

## Ma'lumotlar bazasi jadvallari

`users`, `categories`, `menu_items`, `tables_`, `orders`, `order_items`, `payments`, `reports`, `audit_logs` — sxema: `backend/src/db.js`.
Kassir hisobot shakllantirganda `reports` jadvaliga yoziladi, administrator ularni "Kassir hisobotlari" bo'limida ko'radi. Har bir muhim amal `audit_logs` ga yoziladi.

## API qisqacha

- `GET /api/public/menu`, `GET /api/public/order/:code` — ochiq
- `POST /api/auth/login`, `GET /api/auth/me`
- `/api/admin/*` — faqat admin
- `/api/waiter/*` — faqat ofitsiant
- `/api/chef/*` — faqat oshpaz
- `/api/cashier/*` — faqat kassir

## Muhim

Haqiqiy foydalanishdan oldin: `JWT_SECRET` muhit o'zgaruvchisini o'rnating va boshlang'ich parollarni o'zgartiring.
