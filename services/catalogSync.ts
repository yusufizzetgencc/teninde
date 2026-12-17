/**
 * TENİNDE — Katalogu internetten güncelle (doğrulama kuralları SAF: services/catalogPlan.ts)
 *
 * 1. KATALOG_TABAN_URL/surum.json küçük dosyası indirilir (zaman aşımı 6 sn).
 * 2. Sürüm uygulamaya gömülü katalogla aynıysa (data/parfumler.json → katalogSurumu) hiçbir şey indirilmez ve varsa
 *    eski önbellek silinir (uygulama güncellenince eski önbellek yeni gömülü katalogun önüne geçmesin).
 *    Önbellektekiyle aynıysa da bir şey yapılmaz. Farklıysa parfumler.json indirilir.
 * 3. uzakKatalogDogrula geçerse önbelleğe yazılır (KATALOG_ONBELLEK) ve uygulamaya bildirilir.
 * Hiçbir hata kullanıcıya gösterilmez; her durumda gömülü ya da önceki önbellek kullanılmaya devam eder.
 * Analitik: yalnızca 'catalog_updated' { parfum_sayisi } (içerik gönderilmez).
 */
import { track } from './analytics';
import { DESTEKLENEN_SEMA, KATALOG_TABAN_URL, KatalogSurumu, surumDogrula, uzakKatalogDogrula } from './catalogPlan';
import { loadCatalogCache, saveCatalogCache } from './storage';

export interface KatalogOnbellegi {
  surum: KatalogSurumu;
  parfumler: unknown[];
  alinma: string;
}

const getir = async (url: string, ms = 6000): Promise<unknown> => {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctl.signal, headers: { 'Cache-Control': 'no-cache' } });
    if (!r.ok) throw new Error(String(r.status));
    return await r.json();
  } finally {
    clearTimeout(t);
  }
};

let calisiyor = false;
/**
 * Yeni katalog varsa indirip doğrular ve önbelleğe yazar.
 * Döner: null → değişiklik yok (ya da hata); { onbellek } → uygulama bu önbelleği kullanmalı (null ise gömülü katalog).
 * gomuluKimlikler: uygulamaya gömülü katalogun kimlikleri (yalnızca-ekleme kuralı için); gomuluSurum: onun sürümü.
 */
export async function katalogGuncelle(gomuluKimlikler: string[], gomuluSurum?: string): Promise<{ onbellek: KatalogOnbellegi | null } | null> {
  if (calisiyor) return null;
  calisiyor = true;
  try {
    const surum = surumDogrula(await getir(`${KATALOG_TABAN_URL}/surum.json?t=${Date.now()}`));
    if (!surum || surum.sema > DESTEKLENEN_SEMA) return null;
    const mevcut = await loadCatalogCache();
    if (gomuluSurum && surum.surum === gomuluSurum) {
      if (!mevcut) return null;
      await saveCatalogCache(null);
      return { onbellek: null };
    }
    if (mevcut?.surum.surum === surum.surum) return null;
    const ham = await getir(`${KATALOG_TABAN_URL}/parfumler.json?v=${surum.surum}`, 15000);
    const sonuc = uzakKatalogDogrula(ham, surum, gomuluKimlikler);
    if (!sonuc.ok) {
      if (__DEV__) console.warn('[katalog] reddedildi:', sonuc.neden);
      return null;
    }
    const yeni: KatalogOnbellegi = { surum, parfumler: sonuc.parfumler, alinma: new Date().toISOString() };
    await saveCatalogCache(yeni);
    track('catalog_updated', { parfum_sayisi: sonuc.parfumler.length });
    return { onbellek: yeni };
  } catch {
    return null; // ağ yok, zaman aşımı, bozuk JSON: sessizce geç
  } finally {
    calisiyor = false;
  }
}
