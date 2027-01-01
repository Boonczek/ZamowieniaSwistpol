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

Nie commituj plików `.env` ani kluczy. Na Vercel ustaw te same zmienne w ustawieniach projektu.

## Pierwsi użytkownicy w Supabase

Rejestracja w aplikacji jest wyłączona. Konta zakłada się ręcznie.

1. W Supabase otwórz **SQL Editor** i uruchom migrację [`supabase/migrations/20270102000000_init_profiles_warehouse.sql`](supabase/migrations/20270102000000_init_profiles_warehouse.sql).
2. W **Authentication → Providers → Email** wyłącz publiczną rejestrację (`Enable Sign Up` / `Allow new users to sign up`).
3. W **Authentication → Users** wybierz **Add user** i utwórz konto z e-mailem oraz hasłem. Zaznacz potwierdzenie e-maila, jeśli panel tego wymaga.
4. Skopiuj UUID użytkownika i dodaj profil. Rola `manager` to kierownik, rola `worker` to pracownik / wózkowy:

```sql
insert into public.profiles (id, email, full_name, role)
values
  ('UUID_KIEROWNIKA', 'kierownik@tartak.local', 'Kierownik', 'manager'),
  ('UUID_PRACOWNIKA', 'pracownik@tartak.local', 'Pracownik', 'worker');
```

Bez wiersza w `profiles` zalogowana osoba zobaczy komunikat o braku profilu i nie wejdzie do zakładek.

## Role i uprawnienia

- **Kierownik (`manager`)** później dodaje, edytuje i usuwa zamówienia, zmienia statusy oraz edytuje pozycje magazynowe.
- **Pracownik / Wózkowy (`worker`)** później przegląda zamówienia, oznacza pozycje jako wykonane i zmienia stan przyciskami `+1` / `-1`.

Ten etap zawiera logowanie, ochronę tras i układ z zakładkami. Pełna obsługa zamówień i magazynu przyjdzie później. Schemat oraz RLS są w migracji SQL.

Ochrona tras działa w `src/proxy.ts`. W Next.js 16 plik proxy zastępuje dawne `middleware.ts` i przekierowuje niezalogowanych na `/login`.

## Wdrożenie na Vercel

1. Zaimportuj repozytorium `Boonczek/ZamowieniaSwistpol` w Vercel.
2. Framework: Next.js. Katalog główny: `/`.
3. Dodaj zmienne `NEXT_PUBLIC_SUPABASE_URL` i `NEXT_PUBLIC_SUPABASE_ANON_KEY` dla środowisk Production, Preview i Development.
4. Wdróż gałąź `main` po scaleniu zmian.
5. W Supabase, w **Authentication → URL Configuration**, ustaw Site URL na adres Vercel i dodaj ten adres do Redirect URLs.

Po zmianie zmiennych `NEXT_PUBLIC_*` uruchom ponowne wdrożenie, bo Next.js wstawia je podczas budowania.
