/**
 * TENİNDE — Şişe tasarım kuralları (SAF; çizim components/kit/perfume.tsx → Bottle)
 *
 * Fotoğraf ve gerçek şişe kopyası yok (telif + marka hakkı): her şişe aşağıdaki kurallardan üretilen SOYUT bir çizimdir.
 * Hangi şişeler aynı, hangileri farklı?
 *  1. MARKA = tasarım dili. Aynı markanın tüm şişeleri aynı kapak türünü, kapak malzemesini, cam tonunu ve etiket
 *     stilini paylaşır; gövde şekli markanın 3 şekillik "ailesinden" seçilir.
 *  2. Niş evler (ve tek şişe kullanan evler: TEK_SISE_EVLERI) TEK İMZA ŞİŞE kullanır: o markanın bütün parfümleri
 *     aynı gövdededir; aralarındaki fark sıvının rengi ve koyuluğudur.
 *  3. Tasarımcı markalarda SERİ = şişe. Adın ana kelimesi aynı olanlar (Sauvage / Sauvage Elixir, Le Male / Le Male
 *     Le Parfum, Acqua di Giò / Profumo) aynı gövdeyi ve oranı paylaşır; farklı seriler markanın şekil ailesinden
 *     farklı bir gövde alır.
 *  4. Parfümün kendisi: sıvı rengi ana + ikincil aileden, koyuluğu ve boyun halkası konsantrasyondan gelir
 *     (Cologne açık ve yalın boyun → Parfum koyu ve kalın altın halka).
 * Gerçek logo çizilmez; marka adı yalnızca düz yazıyla, camın etiketine "kazınır".
 * Yeni şekil/kapak eklemek: SEKILLER ya da KAPAKLAR'a ekle — markalar kendiliğinden dağılır (testler çeşitliliği denetler).
 */

export type Sekil =
  | 'yuvarlak' | 'uzun' | 'kare' | 'eczane' | 'elmas' | 'damla' | 'oval' | 'silindir'
  | 'piramit' | 'ters_trapez' | 'kemer' | 'yassi' | 'obelisk' | 'omuzlu';
export type Kapak = 'kup' | 'sutun' | 'kure' | 'levha' | 'disk' | 'kristal' | 'halka' | 'blok';
export type Malzeme = 'altin' | 'gumus' | 'siyah' | 'fildisi' | 'ahsap' | 'tas';
export type Cam = 'seffaf' | 'buzlu' | 'koyu';
export type Etiket = 'kart' | 'serit' | 'kazima' | 'plaka';
export type Halka = 'yok' | 'ince' | 'kalin';

/** 14 gövde (100×115 tuval, taban y=104). sol/sag: etiket ve yazı için kullanılabilir genişlik. */
export const SEKILLER: Record<Sekil, { d: string; ust: number; sol: number; sag: number }> = {
  yuvarlak: { d: 'M50 44 A30 30 0 1 1 49.9 44 Z', ust: 44, sol: 26, sag: 74 },
  uzun: { d: 'M35 34 H65 Q69 34 69 39 V99 Q69 104 64 104 H36 Q31 104 31 99 V39 Q31 34 35 34 Z', ust: 34, sol: 33, sag: 67 },
  kare: { d: 'M27 46 H73 Q78 46 78 51 V99 Q78 104 73 104 H27 Q22 104 22 99 V51 Q22 46 27 46 Z', ust: 46, sol: 24, sag: 76 },
  eczane: { d: 'M38 44 H62 L77 57 V100 Q77 104 73 104 H27 Q23 104 23 100 V57 Z', ust: 44, sol: 25, sag: 75 },
  elmas: { d: 'M50 42 L80 57 V89 L50 104 L20 89 V57 Z', ust: 42, sol: 24, sag: 76 },
  damla: { d: 'M50 42 C28 64 22 80 25 92 Q30 104 50 104 Q70 104 75 92 C78 80 72 64 50 42 Z', ust: 42, sol: 30, sag: 70 },
  oval: { d: 'M50 44 A26 30 0 1 1 49.9 44 Z', ust: 44, sol: 28, sag: 72 },
  silindir: { d: 'M36 40 Q36 31 50 31 Q64 31 64 40 V98 Q64 104 58 104 H42 Q36 104 36 98 Z', ust: 31, sol: 37, sag: 63 },
  piramit: { d: 'M35 44 H65 L76 99 Q77 104 72 104 H28 Q23 104 24 99 Z', ust: 44, sol: 30, sag: 70 },
  ters_trapez: { d: 'M23 46 H77 L70 99 Q69 104 64 104 H36 Q31 104 30 99 Z', ust: 46, sol: 28, sag: 72 },
  kemer: { d: 'M24 104 V72 A26 26 0 0 1 76 72 V104 Z', ust: 46, sol: 26, sag: 74 },
  yassi: { d: 'M22 62 H78 Q85 62 85 69 V97 Q85 104 78 104 H22 Q15 104 15 97 V69 Q15 62 22 62 Z', ust: 62, sol: 18, sag: 82 },
  obelisk: { d: 'M42 30 H58 L66 101 Q66 104 63 104 H37 Q34 104 34 101 Z', ust: 30, sol: 38, sag: 62 },
  omuzlu: { d: 'M40 44 H60 Q74 47 76 60 V98 Q76 104 70 104 H30 Q24 104 24 98 V60 Q26 47 40 44 Z', ust: 44, sol: 26, sag: 74 },
};
export const SEKIL_LISTESI = Object.keys(SEKILLER) as Sekil[];
export const KAPAKLAR: Kapak[] = ['kup', 'sutun', 'kure', 'levha', 'disk', 'kristal', 'halka', 'blok'];
const MALZEMELER: Malzeme[] = ['altin', 'gumus', 'siyah', 'fildisi', 'altin', 'gumus', 'siyah', 'ahsap', 'tas'];
const CAMLAR: Cam[] = ['seffaf', 'seffaf', 'seffaf', 'buzlu', 'buzlu', 'koyu'];
const ETIKETLER: Etiket[] = ['kart', 'serit', 'kazima', 'plaka'];

/** Niş olmasa da tüm parfümlerini aynı şişede sunan evler */
export const TEK_SISE_EVLERI = new Set(['Jo Malone London', 'Maison Margiela', 'Bargello', 'MAD']);

export const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };

// Küçük harf (Türkçe kuralı DEĞİL: "Invictus" → "ınvictus" olmasın), aksansız; L'/D' öneki atılır, diğer kesme birleşir (J'adore → jadore)
const sade = (s: string) => s.replace(/İ/g, 'i').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/(^|[^a-z])[ld][’']/g, '$1').replace(/[’']/g, '');
/** Seri anahtarı için atılan kelimeler: artikeller, konsantrasyon/varyant ve cinsiyet ekleri */
const SERI_DISI = new Set([
  'le', 'la', 'les', 'un', 'une', 'the', 'de', 'di', 'du', 'd', 'of', 'a', 'pour', 'for', 'by', 'in', 'and', '&',
  'homme', 'femme', 'man', 'men', 'woman', 'women', 'uomo', 'donna', 'lady', 'her', 'him', 'very',
  'eau', 'parfum', 'toilette', 'cologne', 'edp', 'edt', 'extrait', 'profumo', 'elixir', 'intense', 'absolu', 'extreme', 'no', 'n°5',
]);

/** Tasarımcı markalarda seri: adın marka kelimeleri ve ekler atıldıktan sonraki ilk anlamlı kelimesi ('' = markanın imza şişesi) */
export function seriAnahtari(isim: string, marka = ''): string {
  const markaKelime = new Set(sade(marka).split(/[^a-z0-9]+/).filter(Boolean));
  const kelimeler = sade(isim).split(/[^a-z0-9°]+/).filter(k => k && !SERI_DISI.has(k) && !markaKelime.has(k) && !/^\d+$/.test(k));
  return kelimeler[0] ?? '';
}

/** Cama yazılacak marka adı (en fazla 14 harf; uzunsa baş harfler: Yves Saint Laurent → YSL) */
export function markaYazisi(marka: string | undefined, tr = false): string {
  const m = (marka ?? '').trim();
  if (!m) return '';
  const buyuk = (s: string) => (tr ? s.toLocaleUpperCase('tr') : s.toUpperCase());
  const sadeAd = m.replace(/^(Parfums de |Maison (?=Margiela))/i, '').replace(/ (London|Paris)$/i, '');
  if (sadeAd.length <= 14) return buyuk(sadeAd);
  return buyuk(sadeAd.split(/\s+/).filter(k => !/^(a|de|of|&)$/i.test(k)).map(k => k[0]).join(''));
}

export interface SiseTasarimi {
  sekil: Sekil;
  /** Gövde genişlik oranı (0.9–1.06) */
  en: number;
  kapak: Kapak;
  malzeme: Malzeme;
  cam: Cam;
  etiket: Etiket;
  halka: Halka;
  /** Sıvı opaklığı (konsantrasyon) */
  sivi: number;
  /** Boyun yüksekliği */
  boyun: number;
}

export interface SiseGirdisi {
  id?: string;
  isim: string;
  marka?: string;
  tip: string;
  nis?: boolean;
  konsantrasyon?: string;
}

const SIVI: Record<string, number> = { eau_fraiche: 0.45, eau_de_cologne: 0.5, eau_de_toilette: 0.68, eau_de_parfum: 0.84, parfum: 0.97, extrait: 0.97 };
const HALKA: Record<string, Halka> = { eau_fraiche: 'yok', eau_de_cologne: 'yok', eau_de_toilette: 'ince', eau_de_parfum: 'ince', parfum: 'kalin', extrait: 'kalin' };

/** Tek imza şişe mi? (niş evler + TEK_SISE_EVLERI) */
export const imzaSisesiMi = (p: Pick<SiseGirdisi, 'marka' | 'nis'>) => !!p.nis || TEK_SISE_EVLERI.has(p.marka ?? '');

export function siseTasarimi(p: SiseGirdisi): SiseTasarimi {
  const marka = p.marka?.trim() || `aile:${p.tip}`;
  const m = hash(sade(marka));
  // Markanın 3 şekillik ailesi: komşu olmayan üç şekil (ör. yuvarlak, oval, kemer gibi akraba değil, çeşitli)
  const aile = [0, 5, 9].map(k => SEKIL_LISTESI[(m + k) % SEKIL_LISTESI.length]);
  const imza = imzaSisesiMi(p) || !p.marka;
  const seri = imza ? '' : seriAnahtari(p.isim, p.marka);
  const s = hash(`${sade(marka)}|${seri}`);
  const sekil = seri ? aile[s % 3] : aile[0];
  const konsantrasyon = p.konsantrasyon ?? 'eau_de_parfum';
  return {
    sekil,
    en: 0.9 + ((s >>> 4) % 9) / 8 * 0.16,
    kapak: p.nis ? (['levha', 'blok', 'kup', 'disk'] as Kapak[])[(m >>> 3) % 4] : KAPAKLAR[(m >>> 3) % KAPAKLAR.length],
    malzeme: MALZEMELER[(m >>> 7) % MALZEMELER.length],
    cam: CAMLAR[(m >>> 11) % CAMLAR.length],
    etiket: ETIKETLER[(m >>> 15) % ETIKETLER.length],
    halka: HALKA[konsantrasyon] ?? 'ince',
    sivi: SIVI[konsantrasyon] ?? 0.8,
    boyun: 5 + ((m >>> 19) % 3),
  };
}
