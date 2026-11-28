/**
 * Uygulama araçları — tek liste. Hepsi gruplu olarak "Tenindekiler" sekmesinde ((tabs)/tenindekiler);
 * Bugün ekranı "Tenindekiler" vitrininde bağlama göre sıralayıp gösterir (onerilenAraclar → vitrinSirasi). premium: true olanlar abonelik ister (ekran içinde ikinci bir kilit katmanı da vardır).
 */
import type { IconName } from '@/components/kit';

export type AracGrubu = 'gunluk' | 'kesif' | 'alisveris';

export interface Tool {
  id: string;
  route: string;
  title: string;
  desc: string;
  icon: IconName;
  premium: boolean;
  grup: AracGrubu;
}

export const ARAC_GRUPLARI: { id: AracGrubu; baslik: string; aciklama: string }[] = [
  { id: 'gunluk', baslik: 'Teninizi tanıyın', aciklama: 'Kokular sizde nasıl davranıyor, ölçün ve kaydedin.' },
  { id: 'kesif', baslik: 'Karar verin', aciklama: 'Bugün ne sıkacağınızı ya da ne alacağınızı seçin.' },
  { id: 'alisveris', baslik: 'Alışveriş ve paylaşım', aciklama: 'Mağazada, hediyede ve arkadaşlarınızla.' },
];

/** Tenindekiler sekmesinin en üstünde ayrıca öne çıkarılan araç */
export const ONE_CIKAN_ARAC = 'advisor';

export const TOOLS: Tool[] = [
  { id: 'advisor', route: '/advisor', title: 'Koku Danışmanı', desc: 'Sorun, dolabınızdan seçsin', icon: 'chatbubble-ellipses-outline', premium: false, grup: 'kesif' },
  // Akşam değerlendirmesi ücretsiz (öğrenen motoru besler); ekran içinde yalnızca geçmiş aylar, ay özeti ve "en uzun kalanlar" Premium
  { id: 'diary', route: '/diary', title: 'Koku Günlüğü', desc: 'Akşam kaydı ve takvim', icon: 'journal-outline', premium: false, grup: 'gunluk' },
  // Teninde Lab ücretsiz: ten öğrenmesinin en güçlü kaynağı (Premium yalnızca eğri karşılaştırma)
  { id: 'lab', route: '/lab', title: 'Teninde Lab', desc: 'Kalıcılık testi: sizde kaç saat?', icon: 'flask-outline', premium: false, grup: 'gunluk' },
  { id: 'report', route: '/report', title: 'Koku hafızam', desc: 'Aylık rapor ve tespitler', icon: 'analytics-outline', premium: false, grup: 'gunluk' },
  { id: 'spin', route: '/spin', title: 'Kararsız mısınız?', desc: 'Dolabınızdan rastgele seçim', icon: 'shuffle-outline', premium: true, grup: 'kesif' },
  { id: 'mood', route: '/mood', title: 'Ruh Hali', desc: 'Bugünkü hissinize göre', icon: 'pulse-outline', premium: true, grup: 'kesif' },
  { id: 'similar', route: '/similar', title: 'Benzerini bul', desc: 'Sevdiğinizden yola çıkın', icon: 'copy-outline', premium: false, grup: 'kesif' },
  { id: 'compare', route: '/compare', title: 'Karşılaştır', desc: 'İki parfüm yan yana', icon: 'git-compare-outline', premium: false, grup: 'kesif' },
  { id: 'layering', route: '/layering', title: 'Katmanlama', desc: 'Parfümlerinizi birleştirin', icon: 'layers-outline', premium: true, grup: 'kesif' },
  { id: 'store', route: '/store', title: 'Mağaza modu', desc: 'Denenecekler ve rehber', icon: 'storefront-outline', premium: false, grup: 'alisveris' },
  { id: 'gift', route: '/gift', title: 'Hediye Asistanı', desc: 'Başkası için bulun', icon: 'gift-outline', premium: true, grup: 'alisveris' },
  { id: 'friend', route: '/friend', title: 'Koku uyumu', desc: 'Arkadaşınızla karşılaştırın', icon: 'people-outline', premium: false, grup: 'alisveris' },
];

/**
 * Bugün ekranında gösterilecek en fazla 4 araç — kullanıcının durumuna göre:
 * açık Lab testi varsa "Teninde Lab"; dolabı boşsa "Benzerini bul", doluysa "Kararsız mısınız?";
 * akşam ve bugün kayıt varsa "Koku Günlüğü"; ayın son haftası "Koku hafızam".
 */
export function onerilenAraclar(d: { dolapDolu: boolean; bugunKayitVar: boolean; saat: number; ayinGunu: number; ayGunSayisi: number; labAcik?: boolean }): Tool[] {
  // Açık bir Lab testi varsa en öne: gözlem girilmezse test boşa gider
  const sira: string[] = d.labAcik ? ['lab', 'advisor'] : ['advisor'];
  if (d.bugunKayitVar && d.saat >= 17) sira.push('diary');
  sira.push(d.dolapDolu ? 'spin' : 'similar');
  if (d.ayGunSayisi - d.ayinGunu < 7 || d.ayinGunu <= 2) sira.push('report');
  sira.push('store', 'friend', 'compare', 'similar');
  const ids = [...new Set(sira)].slice(0, 4);
  return ids.map(id => TOOLS.find(t => t.id === id)!).filter(Boolean);
}

/** Bugün ekranındaki "Tenindekiler" vitrini: önce bağlama uygun olanlar, sonra kalan tüm araçlar (kullanıcı hepsini görsün) */
export function vitrinSirasi(d: Parameters<typeof onerilenAraclar>[0]): Tool[] {
  const once = onerilenAraclar(d);
  return [...once, ...TOOLS.filter(t => !once.includes(t))];
}
