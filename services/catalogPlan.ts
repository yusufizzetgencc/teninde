/**
 * TENİNDE — İnternetten güncellenen katalog: SAF mantık (test edilir: __tests__/engine.test.ts)
 *
 * Katalog uygulamanın içine gömülüdür (data/parfumler.json). Ayrıca aynı dosya GitHub Pages'te yayımlanır
 * (docs/katalog/v1/, scripts/build_parfumler.py üretir). Uygulama açılışta küçük surum.json'a bakar, yeni sürüm
 * varsa parfumler.json'u indirir, BURADAKİ kurallarla doğrular ve önbelleğe alır. Böylece yeni parfümler
 * App Store güncellemesi beklemeden herkese ulaşır. İnternet yoksa ya da doğrulama geçmezse gömülü katalog kullanılır.
 *
 * Güvenlik/kalite kuralları (bozuk ya da eksik bir dosya kullanıcının verisini ASLA bozamaz):
 *  - sema > DESTEKLENEN_SEMA ise hiç kullanılmaz (ileride biçim değişirse eski uygulamalar etkilenmez)
 *  - kimlikler p001… biçiminde, benzersiz; gömülü katalogdaki HER kimlik uzakta da olmalı (yalnızca ekleme;
 *    favori/dolap/günlük kayıtları kimliğe bağlı olduğu için silme/yeniden numaralama kabul edilmez)
 *  - her kayıt zorunlu alanları ve geçerli değerleri taşımalı; tek bir bozuk kayıt bütün güncellemeyi reddeder
 *
 * Genişletme: Parfum'a yeni (isteğe bağlı) bir alan eklemek sürümü bozmaz; doğrulama yalnızca zorunlu alanlara
 * bakar, bilinmeyen alanları olduğu gibi geçirir. Zorunlu bir alan ya da anlam değişikliği gerekiyorsa
 * DESTEKLENEN_SEMA ve yayın klasörü (v2) birlikte artırılır.
 */
import type { Parfum } from '@/types';

export const DESTEKLENEN_SEMA = 1;
export const KATALOG_TABAN_URL = 'https://yusufizzetgencc.github.io/teninde/katalog/v1';

export interface KatalogSurumu {
  sema: number;
  /** İçerik özeti (sha256'nın ilk 16 karakteri); değişince yeni sürüm demektir */
  surum: string;
  parfumSayisi: number;
  olusturma: string;
}

const AILELER = ['Çiçeksi', 'Odunsu', 'Ferah', 'Amber', 'Baharatlı', 'Meyvemsi', 'Tatlı', 'Yeşil', 'Oryantal', 'Aquatik', 'Deri', 'Pudralı'];
const MEVSIMLER = ['İlkbahar', 'Yaz', 'Sonbahar', 'Kış', 'Tüm Mevsimler'];
const CINSIYET = ['erkek', 'kadın', 'unisex'];
const YOGUNLUK = ['hafif', 'orta', 'yogun'];
const KALICILIK = ['kisa', 'orta', 'uzun'];
const ORTAM = ['kapali', 'acik', 'her_ikisi'];
const KIMLIK = /^p\d{3,}$/;

const dizi = (x: unknown): x is string[] => Array.isArray(x) && x.every(s => typeof s === 'string');

export function surumDogrula(x: unknown): KatalogSurumu | null {
  if (!x || typeof x !== 'object') return null;
  const s = x as Record<string, unknown>;
  if (typeof s.sema !== 'number' || typeof s.surum !== 'string' || typeof s.parfumSayisi !== 'number') return null;
  if (s.sema > DESTEKLENEN_SEMA || s.surum.length < 6) return null;
  return { sema: s.sema, surum: s.surum, parfumSayisi: s.parfumSayisi, olusturma: typeof s.olusturma === 'string' ? s.olusturma : '' };
}

/** Tek kayıt: zorunlu alanlar ve geçerli değerler. Sorun varsa kısa neden, yoksa null. */
export function kayitHatasi(p: unknown): string | null {
  if (!p || typeof p !== 'object') return 'nesne değil';
  const r = p as Record<string, unknown>;
  if (typeof r.id !== 'string' || !KIMLIK.test(r.id)) return 'kimlik';
  if (typeof r.isim !== 'string' || !r.isim.trim()) return `${r.id}: isim`;
  if (typeof r.tip !== 'string' || !AILELER.includes(r.tip)) return `${r.id}: tip`;
  if (r.ikincilTip != null && (typeof r.ikincilTip !== 'string' || !AILELER.includes(r.ikincilTip))) return `${r.id}: ikincilTip`;
  const n = r.notalar as Record<string, unknown> | undefined;
  if (!n || !dizi(n.ust) || !dizi(n.orta) || !dizi(n.alt)) return `${r.id}: notalar`;
  if (!dizi(r.mevsim) || !r.mevsim.every(m => MEVSIMLER.includes(m))) return `${r.id}: mevsim`;
  if (typeof r.cinsiyet !== 'string' || !CINSIYET.includes(r.cinsiyet)) return `${r.id}: cinsiyet`;
  if (typeof r.yogunluk !== 'string' || !YOGUNLUK.includes(r.yogunluk)) return `${r.id}: yogunluk`;
  if (typeof r.kalicilik !== 'string' || !KALICILIK.includes(r.kalicilik)) return `${r.id}: kalicilik`;
  if (typeof r.ortam !== 'string' || !ORTAM.includes(r.ortam)) return `${r.id}: ortam`;
  for (const k of ['kullanimAmaci', 'iklim', 'aktivite', 'kiyafetStili', 'etiketler']) if (!dizi(r[k])) return `${r.id}: ${k}`;
  if (typeof r.aciklama !== 'string') return `${r.id}: aciklama`;
  if (r.ozel) return `${r.id}: özel kayıt katalogda olamaz`;
  return null;
}

export type UzakKatalogSonucu = { ok: true; parfumler: Parfum[] } | { ok: false; neden: string };

/**
 * İndirilen parfumler.json'u doğrular. gomuluKimlikler: uygulamanın içindeki katalogun kimlikleri.
 * Dönen parfümler henüz zenginleştirilmemiştir (AppContext zenginlestirParfum'dan geçirir).
 */
export function uzakKatalogDogrula(ham: unknown, surum: KatalogSurumu, gomuluKimlikler: string[]): UzakKatalogSonucu {
  if (surum.sema > DESTEKLENEN_SEMA) return { ok: false, neden: 'desteklenmeyen şema' };
  const liste = (ham && typeof ham === 'object' ? (ham as Record<string, unknown>).parfumler : null);
  if (!Array.isArray(liste)) return { ok: false, neden: 'parfumler dizisi yok' };
  if (liste.length !== surum.parfumSayisi) return { ok: false, neden: 'sayı sürümle uyuşmuyor' };
  if (liste.length < gomuluKimlikler.length) return { ok: false, neden: 'gömülü katalogdan küçük' };
  const gorulen = new Set<string>();
  for (const p of liste) {
    const h = kayitHatasi(p);
    if (h) return { ok: false, neden: h };
    const id = (p as Parfum).id;
    if (gorulen.has(id)) return { ok: false, neden: `${id}: yinelenen kimlik` };
    gorulen.add(id);
  }
  const eksik = gomuluKimlikler.find(id => !gorulen.has(id));
  if (eksik) return { ok: false, neden: `${eksik}: gömülü kimlik eksik` };
  return { ok: true, parfumler: liste as Parfum[] };
}

/** Önbellekteki uzak katalog kullanılabilir mi (gömülüden geri gitmesin) */
export function onbellekKullanilir(onbellek: { parfumler: unknown[] } | null, gomuluSayisi: number): boolean {
  return !!onbellek && Array.isArray(onbellek.parfumler) && onbellek.parfumler.length >= gomuluSayisi;
}

// ───────────── Kimlik taşıma (kişisel parfüm resmi kataloğa girince) ─────────────
/**
 * Kullanıcı verisinde birebir eşleşen kimlikleri değiştirir: { u001: 'p196' }. Tüm yapıyı gezer (nesne/dizi),
 * yalnızca DEĞERİ (ya da nesne ANAHTARI) tam olarak bir eşleşme anahtarı olan metinleri değiştirir; taşınan kimlik
 * içeren metin dizilerinde yinelenenleri atar
 * (ör. favorilerde hem u001 hem p196 varsa tek p196 kalır). Hangi veri türü olursa olsun çalışır; yeni bir
 * depolama anahtarı eklendiğinde ayrıca bir şey yapmak gerekmez.
 */
export function kimlikleriTasi<T>(deger: T, eslesme: Record<string, string>): T {
  const gez = (x: unknown): unknown => {
    if (typeof x === 'string') return Object.prototype.hasOwnProperty.call(eslesme, x) ? eslesme[x] : x;
    if (Array.isArray(x)) {
      const yeni = x.map(gez);
      // Yalnızca taşınan bir kimlik içeren metin dizilerinde yinelenen atılır (başka dizilere dokunulmaz)
      const tasindi = x.some(v => typeof v === 'string' && Object.prototype.hasOwnProperty.call(eslesme, v));
      return tasindi && yeni.every(v => typeof v === 'string') ? yeni.filter((v, i) => yeni.indexOf(v) === i) : yeni;
    }
    if (x && typeof x === 'object') {
      // Kimliğe göre anahtarlanmış nesneler ({ u001: … }) de taşınır; hedef anahtar zaten varsa o korunur
      const o: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(x as Record<string, unknown>)) {
        const hedef = Object.prototype.hasOwnProperty.call(eslesme, k) ? eslesme[k] : k;
        if (hedef !== k && Object.prototype.hasOwnProperty.call(x, hedef)) continue;
        o[hedef] = gez(v);
      }
      return o;
    }
    return x;
  };
  return gez(deger) as T;
}
