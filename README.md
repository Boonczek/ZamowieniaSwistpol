# Zamówienia Świstpol

Zamknięta aplikacja magazynu i zamówień tartaku Świstpol. Niezalogowany użytkownik widzi wyłącznie ekran logowania. Nie ma publicznej rejestracji.

## Uruchomienie lokalne

1. Zainstaluj zależności:

```bash
npm install
```

2. Skopiuj wzór zmiennych środowiskowych i uzupełnij dane projektu Supabase:

```bash
cp .env.example .env.local
```

3. Uruchom serwer deweloperski:

```bash
npm run dev
```

Aplikacja działa pod [http://localhost:3000](http://localhost:3000).

Budowanie produkcyjne:

```bash
npm run build
npm start
```

Jeśli zmienne środowiskowe nie są ustawione, aplikacja nadal się buduje. Ekran logowania pokazuje wtedy komunikat o braku konfiguracji zamiast przerywać działanie.

## Wymagane zmienne środowiskowe

| Zmienna | Opis |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Adres projektu Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Publiczny klucz `anon` projektu Supabase |

Nie commituj plików `.env` ani kluczy. Na Vercel ustaw te same zmienne w ustawieniach projektu. Klucza `SERVICE_ROLE_KEY` nie wolno umieszczać w kodzie klienta ani w zmiennych `NEXT_PUBLIC_*`.

## Pierwsze uruchomienie bazy

1. W Supabase otwórz **SQL Editor** i uruchom migrację [`supabase/migrations/20270102000000_init_profiles_warehouse.sql`](supabase/migrations/20270102000000_init_profiles_warehouse.sql).
2. Następnie uruchom rozszerzenie hali [`supabase/migrations/20270102010000_floor_orders_stock.sql`](supabase/migrations/20270102010000_floor_orders_stock.sql). Ta migracja tylko dodaje kolumny, indeksy i funkcje. Nie usuwa danych.
3. Uruchom poprawkę odczytu profilu [`supabase/migrations/20270102130000_fix_profiles_rls_grants.sql`](supabase/migrations/20270102130000_fix_profiles_rls_grants.sql). Nadaje `GRANT` roli `authenticated`, prostuje RLS i dodaje `get_my_profile()`. Nie usuwa danych.
4. W **Authentication → Providers → Email** wyłącz publiczną rejestrację (`Enable Sign Up` / `Allow new users to sign up`).

Jeśli wcześniejsze migracje już działają na produkcji, wklej tylko brakujące pliki SQL, w tym poprawkę profilu.

## Krótki przewodnik kierownika

### Dodawanie pracowników

1. W Supabase otwórz **Authentication → Users**.
2. Wybierz **Add user** i utwórz konto z e-mailem oraz hasłem. Zaznacz potwierdzenie e-maila, jeśli panel tego wymaga.
3. Skopiuj UUID użytkownika.

### Role w tabeli profiles

W **SQL Editor** dodaj profil. Rola `manager` to kierownik, rola `worker` to pracownik / wózkowy:

```sql
insert into public.profiles (id, email, full_name, role)
values
  ('UUID_KIEROWNIKA', 'kierownik@tartak.local', 'Kierownik', 'manager'),
  ('UUID_PRACOWNIKA', 'pracownik@tartak.local', 'Pracownik', 'worker');
```

Żeby zmienić rolę istniejącej osoby:

```sql
update public.profiles
set role = 'worker'
where email = 'pracownik@tartak.local';
```

Bez wiersza w `profiles` zalogowana osoba zobaczy komunikat o braku profilu i nie wejdzie do zakładek.

### Instalacja na telefonie jako ikona

1. Otwórz aplikację w Chrome albo Safari na telefonie.
2. Zaloguj się.
3. W menu przeglądarki wybierz **Dodaj do ekranu głównego** / **Add to Home Screen**.
4. Na pulpicie pojawi się ikona **Świstpol**. Aplikacja otworzy się jak zwykły program hali.

## Role i uprawnienia

- **Kierownik (`manager`)** dodaje i edytuje zamówienia, duplikuje je dla stałego klienta, drukuje kartę, prowadzi kartotekę magazynu i pobiera stan CSV.
- **Pracownik / Wózkowy (`worker`)** widzi listę do zrobienia, odhacza pozycje, zdejmuje towar ze stanu, oznacza zamówienie jako GOTOWE i zmienia magazyn przyciskami `−5` / `−1` / `+1` / `+5` albo klawiaturą numeryczną.

Ochrona tras działa w `src/proxy.ts`. W Next.js 16 plik proxy zastępuje dawne `middleware.ts` i przekierowuje niezalogowanych na `/login`.

## Wdrożenie na Vercel

1. Zaimportuj repozytorium `Boonczek/ZamowieniaSwistpol` w Vercel.
2. Framework: Next.js. Katalog główny: `/`.
3. Dodaj zmienne `NEXT_PUBLIC_SUPABASE_URL` i `NEXT_PUBLIC_SUPABASE_ANON_KEY` dla środowisk Production, Preview i Development.
4. Wdróż gałąź `main`.
5. W Supabase, w **Authentication → URL Configuration**, ustaw Site URL na adres Vercel i dodaj ten adres do Redirect URLs.

Po zmianie zmiennych `NEXT_PUBLIC_*` uruchom ponowne wdrożenie, bo Next.js wstawia je podczas budowania.
