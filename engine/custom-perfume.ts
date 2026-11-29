/**
 * Kişisel ("sizin eklediğiniz") parfümler — SAF (test edilir: __tests__/engine.test.ts)
 *
 * Katalogda olmayan bir parfümü kullanıcı kendisi ekler. Kayıt tam bir Parfum'dur ve motorun her yerinde
 * (dolap, günün kokusu, öğrenme, benzerlik) katalog parfümü gibi çalışır; ama:
 *  - kimliği "u" öneklidir (u001, u002…) ve katalogla ÇAKIŞAMAZ; numara asla yeniden kullanılmaz
 *    (silinen bir parfümün eski kayıtları yeni bir parfüme bağlanmasın diye sayaç ayrı tutulur),
 *  - ozel: true, dogrulandi: false — arayüzde "Sizin eklediğiniz", asla "doğrulandı" denmez,
 *  - yeni öneri olarak önerilmez (kullanıcı zaten sahip; notaları doğrulanmamış).
 *
 * Kullanıcının girmediği türetilmiş alanlar (kullanım, iklim, ortam, stil, aktivite, günün saati, izlenim…)
 * scripts/build_parfumler.py ile AYNI kurallarla üretilir; aile varsayılanları 195 parfümlük katalogdaki
 * dağılımdan çıkarıldı. Böylece motor kişisel parfümü katalogdakilerle tutarlı puanlar.
 *
 * Genişletme: Parfum tipine yeni bir alan eklenirse burada varsayılanını vermek yeterli
 * (ozelParfumOlustur tek giriş noktasıdır). Girdi tipi geriye dönük uyumludur: eski kayıtlar yeniden
 * oluşturulurken eksik alanlar varsayılanla dolar (bkz. ozelParfumuYenile).
 */
import { Cinsiyet, KokuTipi, KokuYogunlugu, KonsantrasyonTercihi, KullanimAmaci, Mevsim, Parfum, Butce } from '../types';
import { zenginlestirParfum } from './perfume-chemistry';

export const OZEL_ON_EK = 'u';
export const OZEL_ISIM_MAX = 80;
export const OZEL_MARKA_MAX = 60;
export const OZEL_NOTA_MAX = 15; // katman başına

export const KOKU_AILELERI: KokuTipi[] = ['Çiçeksi', 'Odunsu', 'Ferah', 'Amber', 'Baharatlı', 'Meyvemsi', 'Tatlı', 'Yeşil', 'Oryantal', 'Aquatik', 'Deri', 'Pudralı'];

/** Kullanıcının formda girdiği (ya da katalog önerisine gönderilen) ham bilgiler */
export interface OzelParfumGirdisi {
  isim: string;
  marka: string;
  tip: KokuTipi;
  ikincilTip?: KokuTipi | null;
  cinsiyet?: Cinsiyet | null;
  konsantrasyon?: KonsantrasyonTercihi | null;
  notalar?: { ust?: string[]; orta?: string[]; alt?: string[] } | null;
  mevsim?: Mevsim[] | null;
  fiyatAraligi?: Butce | null;
  /** Markanın ürün sayfası (katalog önerisinde doğrulamayı hızlandırır; arayüzde "doğrulandı" demez) */
  kaynakUrl?: string | null;
}

/** Depoda tutulan biçim: girdinin kendisi + kimlik + zaman. Parfum her açılışta girdiden yeniden üretilir. */
export interface OzelParfumKaydi {
  id: string;
  girdi: OzelParfumGirdisi;
  olusturma: string;
  guncelleme: string;
}

export interface OzelParfumDeposu {
  /** Son verilen numara; silme olsa da azalmaz */
  sayac: number;
  kayitlar: OzelParfumKaydi[];
}

export const BOS_OZEL_DEPO: OzelParfumDeposu = { sayac: 0, kayitlar: [] };

// ── Aile varsayılanları (katalog dağılımından) ──
type Varsayilan = { mevsim: Mevsim[]; yogunluk: KokuYogunlugu; kullanim: KullanimAmaci[]; izlenim: string[]; kisilik: string[] };
const AILE: Record<KokuTipi, Varsayilan> = {
  Ferah: { mevsim: ['İlkbahar', 'Yaz', 'Sonbahar'], yogunluk: 'hafif', kullanim: ['gunluk', 'is', 'spor'], izlenim: ['taze', 'enerjik'], kisilik: ['dinamik', 'dogal'] },
  Aquatik: { mevsim: ['İlkbahar', 'Yaz'], yogunluk: 'orta', kullanim: ['gunluk', 'spor', 'is'], izlenim: ['taze', 'enerjik'], kisilik: ['dinamik', 'dogal'] },
  Yeşil: { mevsim: ['İlkbahar', 'Yaz'], yogunluk: 'hafif', kullanim: ['gunluk', 'is'], izlenim: ['taze', 'profesyonel'], kisilik: ['dogal', 'sofistike'] },
  Odunsu: { mevsim: ['İlkbahar', 'Sonbahar', 'Kış'], yogunluk: 'orta', kullanim: ['gunluk', 'is', 'aksam'], izlenim: ['gizemli', 'profesyonel'], kisilik: ['sofistike', 'dogal'] },
  Çiçeksi: { mevsim: ['İlkbahar', 'Sonbahar'], yogunluk: 'orta', kullanim: ['gunluk', 'aksam', 'is'], izlenim: ['cekici', 'taze'], kisilik: ['romantik', 'sofistike'] },
  Meyvemsi: { mevsim: ['İlkbahar', 'Sonbahar'], yogunluk: 'orta', kullanim: ['gunluk', 'aksam'], izlenim: ['cekici', 'enerjik'], kisilik: ['cesur', 'sofistike'] },
  Pudralı: { mevsim: ['İlkbahar', 'Sonbahar'], yogunluk: 'orta', kullanim: ['gunluk', 'aksam', 'is'], izlenim: ['cekici', 'profesyonel'], kisilik: ['sofistike', 'romantik'] },
  Amber: { mevsim: ['Sonbahar', 'Kış'], yogunluk: 'yogun', kullanim: ['aksam', 'ozel'], izlenim: ['gizemli', 'sicak'], kisilik: ['sofistike', 'mistik'] },
  Oryantal: { mevsim: ['Sonbahar', 'Kış'], yogunluk: 'yogun', kullanim: ['aksam', 'ozel', 'romantik'], izlenim: ['cekici', 'sicak', 'gizemli'], kisilik: ['sofistike', 'cesur'] },
  Tatlı: { mevsim: ['Sonbahar', 'Kış'], yogunluk: 'yogun', kullanim: ['aksam', 'ozel', 'gunluk'], izlenim: ['sicak', 'cekici'], kisilik: ['cesur', 'romantik'] },
  Baharatlı: { mevsim: ['Sonbahar', 'Kış'], yogunluk: 'yogun', kullanim: ['aksam', 'ozel'], izlenim: ['sicak', 'cekici'], kisilik: ['cesur', 'sofistike'] },
  Deri: { mevsim: ['Sonbahar', 'Kış'], yogunluk: 'yogun', kullanim: ['aksam', 'ozel'], izlenim: ['gizemli', 'cekici'], kisilik: ['cesur', 'sofistike'] },
};

const TIP_SIFAT: Record<KokuTipi, string> = {
  Çiçeksi: 'çiçeksi', Odunsu: 'odunsu', Ferah: 'ferah', Amber: 'amber tonlu', Baharatlı: 'baharatlı', Meyvemsi: 'meyvemsi',
  Tatlı: 'tatlı', Yeşil: 'yeşil', Oryantal: 'oryantal', Aquatik: 'aquatik', Deri: 'deri karakterli', Pudralı: 'pudralı',
};

/** Konsantrasyon → yoğunluk ve kalıcılık (aile yoğunluğunu bir kademe yukarı/aşağı çeker) */
const YOG_SIRA: KokuYogunlugu[] = ['hafif', 'orta', 'yogun'];
const yogunlukHesapla = (aile: KokuYogunlugu, k?: KonsantrasyonTercihi | null): KokuYogunlugu => {
  const i = YOG_SIRA.indexOf(aile);
  if (k === 'eau_fraiche' || k === 'eau_de_cologne') return 'hafif';
  if (k === 'eau_de_toilette') return YOG_SIRA[Math.min(i, 1)];
  if (k === 'parfum') return YOG_SIRA[Math.min(2, i + 1)];
  return aile; // EDP veya bilinmiyor: ailenin tipik yoğunluğu
};
const kalicilikHesapla = (k?: KonsantrasyonTercihi | null, yog?: KokuYogunlugu) =>
  k === 'eau_fraiche' || k === 'eau_de_cologne' ? 'kisa' as const
  : k === 'eau_de_toilette' ? 'orta' as const
  : k === 'eau_de_parfum' || k === 'parfum' ? 'uzun' as const
  : yog === 'yogun' ? 'uzun' as const : 'orta' as const;

// ── Metin temizliği ──
const tekBosluk = (s: string) => s.replace(/\s+/g, ' ').trim();
/** "bergamot, Biber ,  vanilya" → ['bergamot', 'biber', 'vanilya'] (yinelenenler atılır, en fazla OZEL_NOTA_MAX) */
export function notaListesi(metin: string | string[] | null | undefined): string[] {
  const parca = Array.isArray(metin) ? metin : (metin ?? '').split(/[,;\n]/);
  const out: string[] = [];
  for (const ham of parca) {
    const n = tekBosluk(ham).replace(/İ/g, 'i').replace(/I/g, 'ı').toLowerCase();
    if (n && n.length <= 40 && !out.includes(n)) out.push(n);
    if (out.length >= OZEL_NOTA_MAX) break;
  }
  return out;
}

/** Girdiyi doğrular; sorun yoksa null, varsa kullanıcıya gösterilecek Türkçe mesaj */
export function girdiHatasi(g: Partial<OzelParfumGirdisi>): string | null {
  if (!g.isim || !tekBosluk(g.isim)) return 'Parfümün adını yazın.';
  if (!g.marka || !tekBosluk(g.marka)) return 'Markasını yazın.';
  if (tekBosluk(g.isim).length > OZEL_ISIM_MAX) return `Ad en fazla ${OZEL_ISIM_MAX} karakter olabilir.`;
  if (tekBosluk(g.marka).length > OZEL_MARKA_MAX) return `Marka en fazla ${OZEL_MARKA_MAX} karakter olabilir.`;
  if (!g.tip || !KOKU_AILELERI.includes(g.tip)) return 'Bir koku ailesi seçin.';
  if (g.ikincilTip && !KOKU_AILELERI.includes(g.ikincilTip)) return 'İkinci aile geçersiz.';
  if (g.kaynakUrl && !/^https:\/\/[^\s]{4,290}$/.test(g.kaynakUrl.trim())) return 'Bağlantı https:// ile başlamalı.';
  return null;
}

/** Yeni kimlik: sayaç + 1 (asla yeniden kullanılmaz) */
export function yeniOzelKimlik(depo: OzelParfumDeposu): { id: string; sayac: number } {
  const enBuyuk = depo.kayitlar.reduce((m, k) => Math.max(m, parseInt(k.id.slice(OZEL_ON_EK.length), 10) || 0), 0);
  const sayac = Math.max(depo.sayac, enBuyuk) + 1;
  return { id: `${OZEL_ON_EK}${String(sayac).padStart(3, '0')}`, sayac };
}

export const ozelMi = (id: string | undefined | null) => !!id && id.startsWith(OZEL_ON_EK);

/** Girdiden tam Parfum üretir (build_parfumler.py ile aynı türetme kuralları) */
export function ozelParfumOlustur(id: string, g: OzelParfumGirdisi): Parfum {
  const tip = g.tip;
  const v = AILE[tip];
  const ust = notaListesi(g.notalar?.ust), orta = notaListesi(g.notalar?.orta), alt = notaListesi(g.notalar?.alt);
  const mevsim = g.mevsim && g.mevsim.length ? g.mevsim.filter(m => m !== 'Tüm Mevsimler') : v.mevsim;
  const yogunluk = yogunlukHesapla(v.yogunluk, g.konsantrasyon);
  const kullanim = v.kullanim;

  const iklim = new Set<Parfum['iklim'][number]>();
  if (mevsim.includes('Yaz')) { iklim.add('sicak'); iklim.add('nemli'); }
  if (mevsim.includes('Kış')) { iklim.add('soguk'); iklim.add('kuru'); }
  if (mevsim.includes('İlkbahar') || mevsim.includes('Sonbahar')) iklim.add('iliman');

  const ortam: Parfum['ortam'] = yogunluk === 'yogun' ? (kullanim.some(k => k === 'aksam' || k === 'ozel') ? 'kapali' : 'acik') : 'her_ikisi';

  const stil = new Set<Parfum['kiyafetStili'][number]>();
  if (kullanim.includes('spor')) stil.add('sportif');
  if (kullanim.includes('is')) { stil.add('formal'); stil.add('minimalist'); }
  if (kullanim.some(k => k === 'aksam' || k === 'ozel')) { stil.add('gece'); stil.add('formal'); }
  if (kullanim.includes('gunluk')) stil.add('casual');
  if (v.kisilik.includes('cesur') || v.izlenim.includes('enerjik')) stil.add('trendy');
  if (v.kisilik.includes('dogal')) stil.add('bohem');

  const aktivite = new Set<Parfum['aktivite'][number]>();
  if (kullanim.includes('spor')) aktivite.add('spor');
  if (kullanim.includes('is')) aktivite.add('ofis');
  if (kullanim.some(k => k === 'aksam' || k === 'ozel' || k === 'romantik')) aktivite.add('sosyal');
  if (kullanim.includes('gunluk')) { aktivite.add('ev'); aktivite.add('seyahat'); }

  const saat = new Set<NonNullable<Parfum['gununSaati']>[number]>();
  if (kullanim.some(k => k === 'gunluk' || k === 'is' || k === 'spor')) { saat.add('sabah'); saat.add('oglen'); }
  if (kullanim.some(k => k === 'aksam' || k === 'romantik')) saat.add('aksam');
  if (kullanim.includes('ozel') || yogunluk === 'yogun') saat.add('gece');

  const acilis = ust.slice(0, 2).join(' ve ');
  const iz = alt[0];
  const aciklama = acilis && iz
    ? `${acilis.charAt(0).toLocaleUpperCase('tr')}${acilis.slice(1)} açılışıyla başlayıp ${iz} ile ${TIP_SIFAT[tip]} bir iz bırakır.`
    : `Sizin eklediğiniz ${TIP_SIFAT[tip]} bir koku.`;

  const ikincil = g.ikincilTip && g.ikincilTip !== tip ? g.ikincilTip : undefined;
  return zenginlestirParfum({
    id,
    isim: tekBosluk(g.isim),
    marka: tekBosluk(g.marka),
    notalar: { ust, orta, alt },
    tip,
    ...(ikincil ? { ikincilTip: ikincil } : {}),
    mevsim,
    cinsiyet: g.cinsiyet ?? 'unisex',
    yogunluk,
    kalicilik: kalicilikHesapla(g.konsantrasyon, yogunluk),
    kullanimAmaci: kullanim,
    iklim: [...iklim].sort(),
    ortam,
    aktivite: [...aktivite].sort(),
    kiyafetStili: [...stil].sort(),
    aciklama,
    ...(g.fiyatAraligi ? { fiyatAraligi: g.fiyatAraligi } : {}),
    ...(g.konsantrasyon && g.konsantrasyon !== 'fark_etmez' ? { konsantrasyon: g.konsantrasyon } : {}),
    kisilikTipi: v.kisilik as Parfum['kisilikTipi'],
    izlenim: v.izlenim as Parfum['izlenim'],
    yasGrubu: ['18-24', '25-34', '35-44', '45-54', '55+'],
    gununSaati: [...saat].sort(),
    etiketler: [TIP_SIFAT[tip], ...v.izlenim],
    nis: false,
    dogrulandi: false,
    kaynak: null,
    ozel: true,
  });
}

/** Depodaki tüm kayıtları Parfum'a çevirir (bozuk kayıt atlanır, uygulama çökmez) */
export function ozelParfumler(depo: OzelParfumDeposu): Parfum[] {
  const out: Parfum[] = [];
  for (const k of depo.kayitlar) {
    try {
      if (ozelMi(k.id) && !girdiHatasi(k.girdi)) out.push(ozelParfumOlustur(k.id, k.girdi));
    } catch { /* bozuk kayıt: atla */ }
  }
  return out;
}

// ── Katalogla eşleştirme (kişisel parfüm resmi kataloğa girince taşıma için) ──
const KONSANTRASYON_KELIMELERI = /\b(eau de parfum|eau de toilette|eau de cologne|eau fraiche|extrait de parfum|extrait|parfum|edp|edt|edc)\b/g;
/** "Sauvage Eau de Parfum" ≈ "sauvage edp" ≈ "SAUVAGE" (karşılaştırma için anahtar) */
export function eslesmeAnahtari(s: string): string {
  return s
    .replace(/İ/g, 'i').replace(/I/g, 'ı').toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/ı/g, 'i')
    .replace(/[''`´.]/g, '')
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(KONSANTRASYON_KELIMELERI, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Kişisel parfümlerden katalogda karşılığı olanları bulur: { u001: 'p196' }.
 * Marka VE isim eşleşmeli; konsantrasyon kelimeleri, büyük/küçük harf ve aksanlar yok sayılır.
 * Bir katalog parfümüne birden fazla aday eşleşirse hiçbiri taşınmaz (belirsizlik varsa dokunma).
 */
export function katalogEslesmeleri(ozel: Parfum[], katalog: Parfum[]): Record<string, string> {
  const idx = new Map<string, string[]>();
  for (const p of katalog) {
    if (ozelMi(p.id) || !p.marka) continue;
    const k = `${eslesmeAnahtari(p.marka)}|${eslesmeAnahtari(p.isim)}`;
    idx.set(k, [...(idx.get(k) ?? []), p.id]);
  }
  const out: Record<string, string> = {};
  for (const p of ozel) {
    if (!p.marka) continue;
    const isimAnahtari = eslesmeAnahtari(p.isim);
    if (!isimAnahtari) continue; // ad yalnızca "Parfum" gibi bir kelimeyse eşleştirme yapma
    const adaylar = idx.get(`${eslesmeAnahtari(p.marka)}|${isimAnahtari}`);
    if (adaylar && adaylar.length === 1) out[p.id] = adaylar[0];
  }
  return out;
}
