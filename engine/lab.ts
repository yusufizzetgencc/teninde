/**
 * TENİNDE LAB — kişisel kalıcılık ölçümü (SAF fonksiyonlar)
 *
 * Uygulamanın vaadi ten kimyasıdır; bugüne kadar bunu yalnızca ANKETTEN tahmin ediyorduk.
 * Lab, tahmini gerçek deneyimle değiştirir: kullanıcı parfümü sıkar, uygulama saatler içinde
 * (LAB_KONTROL_SAATLERI) "şu an ne kadar hissediyorsunuz?" diye sorar, gözlemler bir eğri oluşturur.
 *
 * DÜRÜSTLÜK: Telefon kokuyu ÖLÇMEZ. Bunlar kullanıcının kendi gözlemleridir; sonuçlar
 * her yerde "yaklaşık" olarak sunulur (bkz. app/lab.tsx).
 *
 * Koku körlüğü (olfactory fatigue): insan kendi üzerindeki kokuya alışır ve bir süre sonra
 * kendi burnuyla fark etmez. Bu yüzden "başkası fark etti" işaretli bir gözlem, kullanıcı
 * kendisi 0 dese bile en az seviye 1 sayılır (koku devam ediyordur).
 *
 * Ölçek köprüsü: akşam değerlendirmesi 1–5 (<2 / 2–4 / 4–6 / 6–8 / 8+ saat) ile Lab'ın saat
 * cinsinden sonucu SAAT_OLCEGI üzerinden birbirine çevrilir; böylece öğrenen motorun ten
 * kalibrasyonu (engine/learning.ts) iki kaynağı aynı ölçekte toplayabilir.
 */
import { LabGozlem, LabTesti, Parfum, UserPreferences } from '../types';
import { beklenenKalicilik } from './perfume-chemistry';

/** Sıkıştan kaç saat sonra kontrol sorulur */
export const LAB_KONTROL_SAATLERI = [1, 3, 6, 9];

/**
 * 1–5 kalıcılık ölçeğinin saat karşılığı (dizin = puan; 0 kullanılmaz).
 * Akşam değerlendirmesindeki aralıkların orta noktaları: <2 / 2–4 / 4–6 / 6–8 / 8+
 */
export const SAAT_OLCEGI = [0, 1.5, 3, 5, 7, 9.5] as const;

/** Kokunun "bitti" sayıldığı seviye eşiği (0 ile 1 arası; interpolasyon bu noktayı arar) */
export const BITIS_ESIGI = 0.5;

const yuvarla = (n: number) => Math.round(n * 10) / 10;
const kisitla = (n: number, alt: number, ust: number) => Math.max(alt, Math.min(ust, n));

/** 1–5 kalıcılık puanını saate çevirir (parçalı doğrusal). 3 → 5 sa, 3.5 → 6 sa */
export function kalicilikSaati(puan: number): number {
  const p = kisitla(puan, 1, 5);
  const i = Math.min(4, Math.floor(p));
  const kalan = p - i;
  return yuvarla(SAAT_OLCEGI[i] + kalan * (SAAT_OLCEGI[i + 1] - SAAT_OLCEGI[i]));
}

/** Saati 1–5 kalıcılık puanına çevirir (kalicilikSaati'nin tersi). 5 sa → 3 */
export function saatiKalicilik(saat: number): number {
  const s = kisitla(saat, SAAT_OLCEGI[1], SAAT_OLCEGI[5]);
  for (let i = 1; i <= 4; i++) {
    const a = SAAT_OLCEGI[i];
    const b = SAAT_OLCEGI[i + 1];
    if (s <= b) return yuvarla(i + (s - a) / (b - a));
  }
  return 5;
}

/**
 * Gözlemleri sıraya dizer ve koku körlüğü düzeltmesini uygular:
 * "başkası fark etti" işaretliyse seviye en az 1 sayılır.
 */
export function duzeltilmisGozlemler(gozlemler: LabGozlem[]): LabGozlem[] {
  return [...gozlemler]
    .filter(o => typeof o?.saat === 'number' && o.saat >= 0)
    .sort((a, b) => a.saat - b.saat)
    .map(o => (o.baskasiFarkEtti && o.seviye < 1 ? { ...o, seviye: 1 as const } : o));
}

/**
 * Bu testte kokunun tende yaklaşık kaç saat kaldığı.
 * Seviye ≥1 olan SON gözlem ile ondan sonraki İLK 0 gözlemi arasında interpolasyon yapar:
 * son seviye yüksekse koku aralığın sonuna doğru, düşükse başına doğru bitmiştir.
 * Gözlem yoksa null; bitiş gözlemi (0) yoksa son "var" saati ALT SINIR olarak döner.
 */
export function kisiselKalicilikSaati(test: LabTesti): number | null {
  const g = duzeltilmisGozlemler(test.gozlemler);
  if (!g.length) return null;

  let sonVar: LabGozlem | undefined;
  for (const o of g) if (o.seviye >= 1) sonVar = o;

  // Hiç hissedilmemiş: koku ilk kontrolden önce bitmiş → o aralığın ortası
  if (!sonVar) return yuvarla(g[0].saat / 2);

  const ilkSifir = g.find(o => o.saat > sonVar!.saat && o.seviye === 0);
  if (!ilkSifir) return yuvarla(sonVar.saat); // alt sınır: en az bu kadar kalmış

  const oran = (sonVar.seviye - BITIS_ESIGI) / sonVar.seviye; // 1 → 0.5, 4 → 0.875
  return yuvarla(sonVar.saat + (ilkSifir.saat - sonVar.saat) * oran);
}

/** Sonuç kesin mi (bitişi gören 0 gözlemi var mı), yoksa "en az şu kadar" mı */
export function kalicilikAltSinirMi(test: LabTesti): boolean {
  const g = duzeltilmisGozlemler(test.gozlemler);
  let sonVar: LabGozlem | undefined;
  for (const o of g) if (o.seviye >= 1) sonVar = o;
  if (!sonVar) return false;
  return !g.some(o => o.saat > sonVar!.saat && o.seviye === 0);
}

/** Eğri için noktalar (koku körlüğü düzeltmesi uygulanmış, saate göre sıralı) */
export function labEgrisi(test: LabTesti): { saat: number; seviye: number }[] {
  return duzeltilmisGozlemler(test.gozlemler).map(o => ({ saat: o.saat, seviye: o.seviye }));
}

/**
 * Kalibrasyona girebilecek test: tamamlanmış, en az 2 gözlemi olan ve TENE sıkılmış.
 * Yalnızca kıyafete sıkılan parfüm kumaşın davranışını ölçer, tenin değil (CLAUDE.md 3.1 ile aynı kural).
 */
export function labKalibrasyonaUygun(test: LabTesti): boolean {
  const teneSikildi = test.uygulamaYerleri.some(y => y !== 'kiyafet');
  return test.bitti && teneSikildi && duzeltilmisGozlemler(test.gozlemler).length >= 2 && kisiselKalicilikSaati(test) !== null;
}

export interface LabParfumOzeti {
  parfumId: string;
  parfum: Parfum;
  /** Hesaba giren tamamlanmış test sayısı */
  testSayisi: number;
  /** Gözlemlerinizden çıkan ortalama saat (yaklaşık) */
  kisiselSaat: number;
  /** Motorun ten profilinizden beklediği saat */
  beklenenSaat: number;
  /** kisiselSaat − beklenenSaat */
  fark: number;
  /** Testlerin hepsi "en az" türündeyse (bitiş gözlenmemiş) sonuç alt sınırdır */
  altSinir: boolean;
}

/**
 * Parfüm başına "sizde ~X sa · motor tahmini Y sa" özeti.
 * Yalnızca tamamlanmış testler sayılır; en uzun kalan başta.
 */
export function labOzeti(testler: LabTesti[], katalog: Parfum[], prefs: UserPreferences, ph: number): LabParfumOzeti[] {
  const byId = new Map(katalog.map(p => [p.id, p]));
  const grup = new Map<string, { saatler: number[]; altSinir: number }>();

  testler.filter(labKalibrasyonaUygun).forEach(t => {
    const p = byId.get(t.parfumId);
    const saat = kisiselKalicilikSaati(t);
    if (!p || saat === null) return;
    const g = grup.get(t.parfumId) ?? { saatler: [], altSinir: 0 };
    g.saatler.push(saat);
    if (kalicilikAltSinirMi(t)) g.altSinir++;
    grup.set(t.parfumId, g);
  });

  return [...grup.entries()]
    .map(([parfumId, g]) => {
      const parfum = byId.get(parfumId)!;
      const kisiselSaat = yuvarla(g.saatler.reduce((s, x) => s + x, 0) / g.saatler.length);
      const beklenenSaat = kalicilikSaati(beklenenKalicilik(parfum, prefs, ph));
      return {
        parfumId, parfum,
        testSayisi: g.saatler.length,
        kisiselSaat,
        beklenenSaat,
        fark: yuvarla(kisiselSaat - beklenenSaat),
        altSinir: g.altSinir === g.saatler.length,
      };
    })
    .sort((a, b) => b.kisiselSaat - a.kisiselSaat);
}

/** Aynı parfümün farklı fıs sayısıyla sonuçları (Premium karşılaştırma) */
export interface LabFisKarsilastirma {
  fisSayisi: number;
  testSayisi: number;
  kisiselSaat: number;
}

export function labFisKarsilastirmasi(testler: LabTesti[], parfumId: string): LabFisKarsilastirma[] {
  const grup = new Map<number, number[]>();
  testler
    .filter(t => t.parfumId === parfumId && labKalibrasyonaUygun(t))
    .forEach(t => {
      const saat = kisiselKalicilikSaati(t)!;
      grup.set(t.fisSayisi, [...(grup.get(t.fisSayisi) ?? []), saat]);
    });
  return [...grup.entries()]
    .map(([fisSayisi, saatler]) => ({
      fisSayisi,
      testSayisi: saatler.length,
      kisiselSaat: yuvarla(saatler.reduce((s, x) => s + x, 0) / saatler.length),
    }))
    .sort((a, b) => a.fisSayisi - b.fisSayisi);
}

/** Saat değerini kullanıcıya gösterilecek metne çevirir: 7.5 → "~7,5 sa" */
export function saatMetni(saat: number): string {
  const tam = Math.round(saat * 2) / 2;
  return `~${String(tam).replace('.', ',')} sa`;
}

/** Testin başlangıcından bu yana geçen saat (ondalıklı, 0.1 duyarlıkta) */
export function gecenSaat(test: LabTesti, simdi: Date = new Date()): number {
  const bas = new Date(test.baslangic).getTime();
  if (isNaN(bas)) return 0;
  return Math.max(0, yuvarla((simdi.getTime() - bas) / 3_600_000));
}

/** Henüz cevaplanmamış kontrol saatleri (gözlem kaydedilen saatler düşülür) */
export function kalanKontroller(test: LabTesti): number[] {
  const cevaplanan = test.gozlemler.map(o => o.saat);
  // Bir kontrol, ±0.75 saat içinde cevaplandıysa yapılmış sayılır
  return LAB_KONTROL_SAATLERI.filter(s => !cevaplanan.some(c => Math.abs(c - s) <= 0.75));
}

/** Aktif testte sıradaki kontrol: saat ve ne zaman (geçmişse "şimdi") */
export function sonrakiKontrol(test: LabTesti, simdi: Date = new Date()): { saat: number; tarih: Date; gecti: boolean } | null {
  const kalan = kalanKontroller(test);
  if (!kalan.length) return null;
  const bas = new Date(test.baslangic).getTime();
  const gecen = gecenSaat(test, simdi);
  const saat = kalan.find(s => s > gecen) ?? kalan[0];
  return { saat, tarih: new Date(bas + saat * 3_600_000), gecti: saat <= gecen };
}
