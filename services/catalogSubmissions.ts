/**
 * TENİNDE — Kataloğa parfüm önerileri (kullanıcı kendi parfümünü eklerken "Teninde kataloğuna önerin" derse)
 *
 * Akış: öneri önce cihazda kuyruğa alınır (services/storage → KATALOG_ONERILERI), sonra Supabase'e gönderilir.
 * İnternet yoksa ya da Supabase ayarlı değilse (EXPO_PUBLIC_SUPABASE_URL / EXPO_PUBLIC_SUPABASE_ANON_KEY boş) kuyrukta
 * bekler; uygulama her açıldığında yeniden denenir. Öneriler HİÇBİR ZAMAN otomatik yayımlanmaz: doğrulanıp
 * scripts/build_parfumler.py ile kataloğa eklenir (bkz. CLAUDE.md Bölüm 7).
 *
 * Gizlilik: yalnızca parfüm bilgisi gönderilir (ad, marka, aile, notalar, konsantrasyon, isteğe bağlı ürün
 * sayfası, uygulama sürümü). Kullanıcı adı, e-posta, cihaz ya da analitik kimliği GÖNDERİLMEZ. Her öneriye rastgele
 * bir istemci kimliği verilir; yalnızca aynı önerinin iki kez kaydedilmesini önler (veritabanında benzersiz).
 *
 * Veritabanı: public.katalog_onerileri (supabase/katalog_onerileri.sql). Anonim rol yalnızca EKLEYEBİLİR;
 * okuyamaz, değiştiremez, silemez (RLS).
 */
import type { OzelParfumGirdisi } from '@/engine/custom-perfume';
import { notaListesi } from '@/engine/custom-perfume';
import Constants from 'expo-constants';
import { loadCatalogSubmissions, saveCatalogSubmissions } from './storage';

export interface KatalogOnerisi {
  /** Rastgele, yalnızca yinelemeyi önlemek için */
  istemciId: string;
  /** Hangi kişisel parfümden geldi (yalnızca cihazda; gönderilmez) */
  yerelId: string;
  girdi: OzelParfumGirdisi;
  olusturma: string;
  gonderildi: boolean;
  deneme: number;
}

const SUNUCU = process.env.EXPO_PUBLIC_SUPABASE_URL?.replace(/\/+$/, '') ?? '';
const ANAHTAR = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';
export const oneriSunucusuHazir = () => !!SUNUCU && !!ANAHTAR;

const rastgeleKimlik = () => {
  const hex = (n: number) => Array.from({ length: n }, () => Math.floor(Math.random() * 16).toString(16)).join('');
  return `${hex(8)}-${hex(4)}-4${hex(3)}-${(8 + Math.floor(Math.random() * 4)).toString(16)}${hex(3)}-${hex(12)}`;
};

const kaynakUrlGecerli = (u?: string | null) => {
  const t = u?.trim() ?? '';
  return /^https:\/\/\S+$/.test(t) && t.length <= 300;
};

/** Veritabanı satırı (sütun adları supabase/katalog_onerileri.sql ile birebir) */
export function oneriSatiri(o: KatalogOnerisi) {
  const g = o.girdi;
  return {
    istemci_id: o.istemciId,
    isim: g.isim.trim().slice(0, 80),
    marka: g.marka.trim().slice(0, 60),
    tip: g.tip,
    ikincil_tip: g.ikincilTip ?? null,
    cinsiyet: g.cinsiyet ?? null,
    konsantrasyon: g.konsantrasyon && g.konsantrasyon !== 'fark_etmez' ? g.konsantrasyon : null,
    ust: notaListesi(g.notalar?.ust),
    orta: notaListesi(g.notalar?.orta),
    alt: notaListesi(g.notalar?.alt),
    // Veritabanı kuralıyla birebir (ko_kaynak_url): uymayan bağlantı gönderilmez, öneri yine kaydedilir
    kaynak_url: kaynakUrlGecerli(g.kaynakUrl) ? g.kaynakUrl!.trim() : null,
    uygulama_surumu: String(Constants.expoConfig?.version ?? ''),
  };
}

/** Öneriyi kuyruğa ekler ve hemen göndermeyi dener (beklemeden döner) */
export async function oneriKuyrugaEkle(yerelId: string, girdi: OzelParfumGirdisi): Promise<void> {
  const kuyruk = await loadCatalogSubmissions();
  kuyruk.push({ istemciId: rastgeleKimlik(), yerelId, girdi, olusturma: new Date().toISOString(), gonderildi: false, deneme: 0 });
  await saveCatalogSubmissions(kuyruk);
  bekleyenOnerileriGonder().catch(() => {});
}

let calisiyor = false;
/** Kuyruktaki gönderilmemiş önerileri gönderir. Başarılı olanlar işaretlenir; hata olursa sonra tekrar denenir. */
export async function bekleyenOnerileriGonder(): Promise<number> {
  if (calisiyor || !oneriSunucusuHazir()) return 0;
  calisiyor = true;
  let gonderilen = 0;
  try {
    const kuyruk = await loadCatalogSubmissions();
    for (const o of kuyruk) {
      if (o.gonderildi || o.deneme >= 20) continue;
      o.deneme += 1;
      try {
        const yanit = await fetch(`${SUNUCU}/rest/v1/katalog_onerileri`, {
          method: 'POST',
          headers: { apikey: ANAHTAR, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
          body: JSON.stringify(oneriSatiri(o)),
        });
        // 201: kaydedildi · 409: aynı istemci kimliği zaten var (önceki deneme ulaşmış) → gönderilmiş say
        if (yanit.status === 201 || yanit.status === 409) { o.gonderildi = true; gonderilen += 1; }
        else {
          // 400: veri kurala uymuyor (yeniden denemek işe yaramaz) → bu öneriden vazgeç. Diğerleri (sınır, sunucu) sonra denenir.
          if (yanit.status === 400) o.deneme = 20;
          if (__DEV__) console.warn('[katalog önerisi]', yanit.status, await yanit.text());
        }
      } catch {
        break; // ağ yok: kalanları sonraki açılışa bırak
      }
    }
    await saveCatalogSubmissions(kuyruk);
  } finally {
    calisiyor = false;
  }
  return gonderilen;
}
