/**
 * Başlangıç rehberi ("İlk adımlar") — SAF mantık (test edilir: __tests__/engine.test.ts).
 *
 * Zorunlu tek şey "Parfümünüz var mı?" sorusudur (yol). Cevaba göre iki ayrı yol vardır:
 *  - var: dolaba 3 parfüm → ilk kayıt → kalıcılık testi (sıkış anında) → akşam değerlendirmesi
 *  - yok: 3 parfümü denenecekler listesine → mağazada dene → benzerini bul → danışmana sor
 * Adımlar zorlanmaz: her biri "Sonra" ile 1 gün ertelenir; zamana bağlı olanlar (akşam, Lab) yalnızca
 * yapılabilecekleri anda "sırada" olur. Kart, adımlar bitince ya da başlangıçtan REHBER_GUN gün sonra kaybolur;
 * "Gizle" geri alınabilir (Profil → Başlangıç rehberi).
 */
import { dayDiff } from '@/utils/date';

export type RehberYolu = 'var' | 'yok';

export interface RehberDurumu {
  /** "Parfümünüz var mı?" cevabı; null = henüz sorulmadı (eski kullanıcı) */
  yol: RehberYolu | null;
  gizli: boolean;
  /** Rehberin başladığı gün (YYYY-MM-DD); 14 günlük süre buradan sayılır */
  baslangic: string | null;
  /** Adım kimliği → ertelendiği gün */
  ertelenen: Record<string, string>;
  /** Başka ekranlarda işaretlenen adımlar (benzer, danisman) */
  tamamlanan: string[];
  /** Görülen sekme ipuçları */
  ipuclari: string[];
}

export const BOS_REHBER: RehberDurumu = { yol: null, gizli: false, baslangic: null, ertelenen: {}, tamamlanan: [], ipuclari: [] };
export const REHBER_GUN = 14;
export const AKSAM_SAATI = 17;

export type AdimDurumu = 'tamam' | 'sirada' | 'bekliyor' | 'ertelendi' | 'kilitli';

export interface RehberAdimi {
  id: string;
  baslik: string;
  aciklama: string;
  durum: AdimDurumu;
  /** Kilitliyse neden (kullanıcıya gösterilir) */
  kilit?: string;
}

export interface RehberGirdisi {
  rehber: RehberDurumu;
  bugun: string;
  saat: number;
  dolapSayisi: number;
  kayitSayisi: number;
  bugunKayitVar: boolean;
  aksamKayitSayisi: number;
  labSayisi: number;
  denenecekSayisi: number;
  denenmisSayisi: number;
}

interface Tanim { id: string; baslik: string; aciklama: string; tamam: (g: RehberGirdisi) => boolean; kilit?: (g: RehberGirdisi) => string | undefined }

const VAR_YOLU: Tanim[] = [
  { id: 'dolap', baslik: 'Dolabınıza 3 parfüm ekleyin', aciklama: 'Öneriler sahip olduğunuz parfümlerden gelsin.', tamam: g => g.dolapSayisi >= 3 },
  { id: 'kayit', baslik: 'Bugün ne sıktığınızı kaydedin', aciklama: 'Seriniz başlar; uygulama kullanımınızdan öğrenir.', tamam: g => g.kayitSayisi > 0 },
  {
    id: 'lab', baslik: 'Kalıcılık testi yapın', aciklama: 'Sıktığınız parfümü 1, 3, 6 ve 9. saatte sorarız; sizde kaç saat kaldığını ölçeriz.',
    tamam: g => g.labSayisi > 0,
    kilit: g => (g.bugunKayitVar ? undefined : 'Önce bugün ne sıktığınızı kaydedin; test sıkış anında başlar.'),
  },
  {
    id: 'aksam', baslik: 'Akşam: teninizde ne kadar kaldı?', aciklama: 'Bir dakikalık değerlendirme; motor teninizi öğrenir.',
    tamam: g => g.aksamKayitSayisi > 0,
    kilit: g => (!g.bugunKayitVar ? 'Bir kayıt yaptığınız gün akşamı açılır.' : g.saat < AKSAM_SAATI ? `Bu akşam ${AKSAM_SAATI}.00'den sonra açılır.` : undefined),
  },
];

const YOK_YOLU: Tanim[] = [
  { id: 'denenecek', baslik: 'Önerilerinizden 3 parfümü listeye alın', aciklama: 'Mağazada deneyeceklerinizi Mağaza modunda toplayın.', tamam: g => g.denenecekSayisi >= 3 },
  { id: 'magaza', baslik: 'Birini mağazada deneyin', aciklama: 'Denedikten sonra "sevdim / sevmedim" deyin; öneriler buna göre keskinleşir.', tamam: g => g.denenmisSayisi > 0 },
  { id: 'benzer', baslik: 'Sevdiğiniz bir kokunun benzerlerini bulun', aciklama: 'Bildiğiniz bir parfümden yola çıkın.', tamam: g => g.rehber.tamamlanan.includes('benzer') },
  { id: 'danisman', baslik: "Koku Danışmanı'na bir soru sorun", aciklama: '"Ofis için ne alayım?" gibi; teninize göre cevaplar.', tamam: g => g.rehber.tamamlanan.includes('danisman') },
];

/** Yol seçilmemişse tek adım: soru. Seçildiyse o yolun adımları, durumlarıyla. */
export function rehberAdimlari(g: RehberGirdisi): RehberAdimi[] {
  if (!g.rehber.yol) {
    return [{ id: 'yol', baslik: 'Parfümünüz var mı?', aciklama: 'Cevabınıza göre size uygun adımları gösterelim.', durum: 'sirada' }];
  }
  const tanimlar = g.rehber.yol === 'var' ? VAR_YOLU : YOK_YOLU;
  let siradaVerildi = false;
  return tanimlar.map(t => {
    if (t.tamam(g)) return { id: t.id, baslik: t.baslik, aciklama: t.aciklama, durum: 'tamam' as const };
    const kilit = t.kilit?.(g);
    if (kilit) return { id: t.id, baslik: t.baslik, aciklama: t.aciklama, durum: 'kilitli' as const, kilit };
    const ertelendi = g.rehber.ertelenen[t.id];
    if (ertelendi && dayDiff(ertelendi, g.bugun) < 1) return { id: t.id, baslik: t.baslik, aciklama: t.aciklama, durum: 'ertelendi' as const };
    const durum: AdimDurumu = siradaVerildi ? 'bekliyor' : 'sirada';
    siradaVerildi = true;
    return { id: t.id, baslik: t.baslik, aciklama: t.aciklama, durum };
  });
}

/** Kart görünsün mü: gizlenmemiş, süresi dolmamış ve bitmemiş adım var. */
export function rehberGorunur(rehber: RehberDurumu, adimlar: RehberAdimi[], bugun: string): boolean {
  if (rehber.gizli) return false;
  if (rehber.baslangic && dayDiff(rehber.baslangic, bugun) >= REHBER_GUN) return false;
  return adimlar.some(a => a.durum !== 'tamam');
}

/**
 * "Önerileriniz %X kişisel" — dürüst bir gösterge: yarısı profilin doluluğu, yarısı öğrenen motorun
 * güveni (engine/learning → guven = n/(n+10)). Sinyal geldikçe artar; uydurma bir puan değildir.
 */
export function kisisellikYuzdesi(profilYuzde: number, ogrenmeGuveni: number): number {
  const p = Math.max(0, Math.min(100, profilYuzde));
  const gv = Math.max(0, Math.min(1, ogrenmeGuveni));
  return Math.round(p * 0.5 + gv * 50);
}
