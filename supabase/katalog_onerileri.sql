-- ════════════════════════════════════════════════════════════════════════════════════════════
-- TENİNDE — Kataloğa parfüm önerileri (Supabase · proje: teninde · bölge: eu-central-1)
--
-- Kullanıcı kendi parfümünü eklerken "Teninde kataloğuna önerin" derse uygulama buraya bir satır EKLER
-- (services/catalogSubmissions.ts). Öneriler HİÇBİR ZAMAN otomatik yayımlanmaz: notalar markanın kendi
-- sayfasından doğrulanır ve scripts/build_parfumler.py ile kataloğa eklenir (CLAUDE.md Bölüm 7).
--
-- Güvenlik:
--  • Uygulama (anon rolü) yalnızca INSERT yapabilir, yalnızca aşağıda sayılan sütunlara. Okuyamaz,
--    değiştiremez, silemez. İnceleme sütunları (durum, katalog_id, inceleme_notu) yalnızca panelden.
--  • Kişisel veri YOK: ad/e-posta/cihaz kimliği tutulmaz. istemci_id rastgeledir, yalnızca aynı önerinin
--    iki kez kaydedilmesini önler (benzersiz).
--  • Tüm alanlar uzunluk/değer kısıtlı; saatlik toplam öneri sınırı var (kötüye kullanıma karşı).
--
-- Değişiklik yapmak: bu dosyayı güncelleyip Supabase → SQL Editor'da çalıştırın. Dosya tekrar çalıştırılabilir
-- (idempotent): tablo varsa yeniden oluşturmaz; kısıt/izin/politika/görünüm baştan kurulur.
-- Yeni bir alan eklerken: sütunu "alter table ... add column if not exists" ile ekleyin, GRANT listesine yazın,
-- services/catalogSubmissions.ts → oneriSatiri'na ekleyin.
-- ════════════════════════════════════════════════════════════════════════════════════════════

-- Metin dizisi doğrulaması: her öğe 1–40 karakter
create or replace function public.teninde_nota_dizisi_gecerli(d text[])
returns boolean language sql immutable as $$
  select coalesce(bool_and(char_length(btrim(x)) between 1 and 40), true) from unnest(d) as x
$$;

create table if not exists public.katalog_onerileri (
  id               bigint generated always as identity primary key,
  olusturma        timestamptz not null default now(),
  istemci_id       uuid not null unique,
  isim             text not null,
  marka            text not null,
  tip              text not null,
  ikincil_tip      text,
  cinsiyet         text,
  konsantrasyon    text,
  ust              text[] not null default '{}',
  orta             text[] not null default '{}',
  alt              text[] not null default '{}',
  kaynak_url       text,
  uygulama_surumu  text,
  -- İnceleme (yalnızca panelden / servis rolüyle)
  durum            text not null default 'yeni',
  katalog_id       text,
  inceleme_notu    text
);

-- Kısıtlar (tekrar çalıştırılabilir olsun diye önce kaldırılıp eklenir)
alter table public.katalog_onerileri drop constraint if exists ko_isim;
alter table public.katalog_onerileri add constraint ko_isim check (char_length(btrim(isim)) between 1 and 80);
alter table public.katalog_onerileri drop constraint if exists ko_marka;
alter table public.katalog_onerileri add constraint ko_marka check (char_length(btrim(marka)) between 1 and 60);
alter table public.katalog_onerileri drop constraint if exists ko_tip;
alter table public.katalog_onerileri add constraint ko_tip check (tip in ('Çiçeksi','Odunsu','Ferah','Amber','Baharatlı','Meyvemsi','Tatlı','Yeşil','Oryantal','Aquatik','Deri','Pudralı'));
alter table public.katalog_onerileri drop constraint if exists ko_ikincil_tip;
alter table public.katalog_onerileri add constraint ko_ikincil_tip check (ikincil_tip is null or ikincil_tip in ('Çiçeksi','Odunsu','Ferah','Amber','Baharatlı','Meyvemsi','Tatlı','Yeşil','Oryantal','Aquatik','Deri','Pudralı'));
alter table public.katalog_onerileri drop constraint if exists ko_cinsiyet;
alter table public.katalog_onerileri add constraint ko_cinsiyet check (cinsiyet is null or cinsiyet in ('erkek','kadın','unisex'));
alter table public.katalog_onerileri drop constraint if exists ko_konsantrasyon;
alter table public.katalog_onerileri add constraint ko_konsantrasyon check (konsantrasyon is null or konsantrasyon in ('eau_fraiche','eau_de_cologne','eau_de_toilette','eau_de_parfum','parfum'));
alter table public.katalog_onerileri drop constraint if exists ko_notalar;
alter table public.katalog_onerileri add constraint ko_notalar check (
  cardinality(ust) <= 15 and cardinality(orta) <= 15 and cardinality(alt) <= 15
  and public.teninde_nota_dizisi_gecerli(ust) and public.teninde_nota_dizisi_gecerli(orta) and public.teninde_nota_dizisi_gecerli(alt)
);
alter table public.katalog_onerileri drop constraint if exists ko_kaynak_url;
alter table public.katalog_onerileri add constraint ko_kaynak_url check (kaynak_url is null or (kaynak_url ~ '^https://[^[:space:]]+$' and char_length(kaynak_url) <= 300));
alter table public.katalog_onerileri drop constraint if exists ko_surum;
alter table public.katalog_onerileri add constraint ko_surum check (uygulama_surumu is null or char_length(uygulama_surumu) <= 20);
alter table public.katalog_onerileri drop constraint if exists ko_durum;
alter table public.katalog_onerileri add constraint ko_durum check (durum in ('yeni','inceleniyor','eklendi','reddedildi','yinelenen'));
alter table public.katalog_onerileri drop constraint if exists ko_katalog_id;
alter table public.katalog_onerileri add constraint ko_katalog_id check (katalog_id is null or katalog_id ~ '^p[0-9]{3,}$');

create index if not exists katalog_onerileri_olusturma on public.katalog_onerileri (olusturma desc);
create index if not exists katalog_onerileri_marka_isim on public.katalog_onerileri (lower(btrim(marka)), lower(btrim(isim)));

-- Satır güvenliği + izinler: anon yalnızca belirli sütunlara INSERT
alter table public.katalog_onerileri enable row level security;
revoke all on public.katalog_onerileri from anon, authenticated;
grant insert (istemci_id, isim, marka, tip, ikincil_tip, cinsiyet, konsantrasyon, ust, orta, alt, kaynak_url, uygulama_surumu)
  on public.katalog_onerileri to anon;

drop policy if exists "uygulama yalnizca yeni oneri ekler" on public.katalog_onerileri;
create policy "uygulama yalnizca yeni oneri ekler" on public.katalog_onerileri
  for insert to anon
  with check (durum = 'yeni' and katalog_id is null and inceleme_notu is null);

-- Kötüye kullanıma karşı: son 1 saatte toplam en fazla 300 öneri (tüm istemciler)
create or replace function public.teninde_oneri_sinir()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.katalog_onerileri where olusturma > now() - interval '1 hour') >= 300 then
    raise exception 'saatlik öneri sınırı aşıldı' using errcode = 'P0001';
  end if;
  return new;
end $$;
revoke all on function public.teninde_oneri_sinir() from public, anon, authenticated;

drop trigger if exists katalog_onerileri_sinir on public.katalog_onerileri;
create trigger katalog_onerileri_sinir before insert on public.katalog_onerileri
  for each row execute function public.teninde_oneri_sinir();

-- Öncelik listesi: en çok istenen parfümler (yalnızca panelden; anon erişemez)
create or replace view public.katalog_onerileri_ozet with (security_invoker = true) as
select
  lower(btrim(marka)) as marka_anahtar,
  lower(btrim(isim))  as isim_anahtar,
  min(marka)          as marka,
  min(isim)           as isim,
  count(*)            as istek_sayisi,
  min(olusturma)      as ilk_istek,
  max(olusturma)      as son_istek,
  max(kaynak_url)     as ornek_kaynak
from public.katalog_onerileri
where durum in ('yeni','inceleniyor')
group by 1, 2
order by istek_sayisi desc, son_istek desc;
revoke all on public.katalog_onerileri_ozet from anon, authenticated;
