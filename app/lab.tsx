/**
 * TENİNDE LAB — kişisel kalıcılık testi ekranı
 *
 * Akış: parfümü sık → testi başlat → 1./3./6./9. saatte "ne kadar hissediyorsunuz?" (bildirimle ya da burada)
 * → test bitince kişisel kalıcılık eğriniz çıkar ve öğrenen motorun TEN KALİBRASYONUNA girer (engine/lab.ts).
 *
 * Dürüstlük kuralı: telefon kokuyu ölçmez; bunlar kullanıcının gözlemleridir. Sonuçlar her yerde
 * "yaklaşık" (~) olarak sunulur, kesin değer gibi değil.
 *
 * Ücretsiz: test başlatmak, gözlem girmek, sonucu ve eğriyi görmek.
 * Premium: iki parfümün eğrisini üst üste karşılaştırmak ve aynı parfümün farklı fıs sayısıyla sonuçları.
 */
import { bildirimleriAc, getPermissionStatus } from '@/services/notifications';
import { loadNotificationPreferences } from '@/services/storage';
import { Button, Card, Chip, Divider, EmptyState, Header, Screen, Section, T, useTheme } from '@/components/kit';
import { Bottle, brandCaps, PerfumeRow } from '@/components/kit/perfume';
import { PerfumePicker } from '@/components/kit/PerfumePicker';
import { LabCurve, LabSeri } from '@/components/lab/LabCurve';
import { LabStartSheet } from '@/components/lab/LabStartSheet';
import { LockedFeatureOverlay, PaywallScreen } from '@/components/paywall';
import { BorderRadius, Spacing } from '@/constants/theme';
import { useApp } from '@/context/AppContext';
import {
  gecenSaat, getEffectivePH, kalicilikAltSinirMi, kisiselKalicilikSaati, labEgrisi, labFisKarsilastirmasi,
  labKalibrasyonaUygun, labOzeti, LAB_KONTROL_SAATLERI, saatMetni, sonrakiKontrol,
} from '@/engine';
import { usePremiumGate } from '@/hooks/use-premium-gate';
import { track } from '@/services/analytics';
import { LabSeviye, LabTesti, Parfum } from '@/types';
import { hapticLight, hapticSuccess } from '@/utils/haptics';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

const SEVIYELER: { value: LabSeviye; label: string }[] = [
  { value: 0, label: 'Hiç' },
  { value: 1, label: 'Çok hafif' },
  { value: 2, label: 'Hissediliyor' },
  { value: 3, label: 'Belirgin' },
  { value: 4, label: 'Çok belirgin' },
];

const ORTAM_AD: Record<string, string> = { kapali: 'kapalı ortam', acik: 'açık hava', karisik: 'karışık' };
const YER_AD: Record<string, string> = { boyun: 'boyun', bilek: 'bilek', gogus: 'göğüs', kiyafet: 'kıyafet' };

const sureMetni = (saat: number) => {
  const s = Math.floor(saat);
  const dk = Math.round((saat - s) * 60);
  if (s === 0) return `${dk} dk`;
  return dk ? `${s} sa ${dk} dk` : `${s} sa`;
};

export default function LabScreen() {
  const router = useRouter();
  const c = useTheme();
  const params = useLocalSearchParams<{ test?: string; baslat?: string }>();
  const { parfumler, preferences, etkinPrefs, getParfumById, labTestleri, labBaslat, labGozlemEkle, labBitir, labSil } = useApp();
  const { isPremium, requirePremium, paywallVisible, setPaywallVisible } = usePremiumGate();

  const [picking, setPicking] = useState(false);
  const [baslatilacak, setBaslatilacak] = useState<Parfum | undefined>();
  const [farkEtti, setFarkEtti] = useState(false);
  const [karsilastir, setKarsilastir] = useState<string[]>([]);
  // Geçen süre dakikada bir tazelensin (aktif test kartındaki sayaç)
  const [, tik] = useState(0);
  useEffect(() => {
    const i = setInterval(() => tik(n => n + 1), 60_000);
    return () => clearInterval(i);
  }, []);

  // Bildirimden ya da parfüm sayfasından gelen istekler
  useEffect(() => {
    if (!params.baslat) return;
    const p = parfumler.find(x => x.id === params.baslat);
    if (p) setBaslatilacak(p);
    router.setParams({ baslat: undefined });
  }, [params.baslat, parfumler, router]);

  const ph = useMemo(() => getEffectivePH(preferences), [preferences]);
  const aktif = labTestleri.find(t => !t.bitti);
  const bitenler = labTestleri.filter(t => t.bitti);
  const ozet = useMemo(() => labOzeti(labTestleri, parfumler, etkinPrefs, ph), [labTestleri, parfumler, etkinPrefs, ph]);

  const baslat = async (detay: { fisSayisi: number; uygulamaYerleri: any; ortam: any }) => {
    if (!baslatilacak) return;
    // Lab kontrolleri bildirimsiz çalışamaz: kapalıysa testi başlatırken izin istenir (reddedilse de test başlar)
    // (daha önce reddedildiyse burada Ayarlar'a götürülmez; test akışı bölünmesin)
    if (!(await loadNotificationPreferences()).enabled && (await getPermissionStatus()) !== 'denied') await bildirimleriAc();
    await labBaslat(baslatilacak.id, detay);
    hapticSuccess();
    track('lab_started', {});
    setBaslatilacak(undefined);
  };

  const gozlemGir = async (seviye: LabSeviye) => {
    if (!aktif) return;
    const saat = Math.round(gecenSaat(aktif) * 2) / 2;
    await labGozlemEkle(aktif.id, seviye, { baskasiFarkEtti: farkEtti });
    hapticSuccess();
    track('lab_check', { saat, seviye });
    setFarkEtti(false);
  };

  const bitir = (test: LabTesti) => {
    Alert.alert('Test bitirilsin mi?', 'Gözlemleriniz kaydedilir ve kişisel kalıcılık sonucunuz hesaplanır.', [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Bitir',
        onPress: async () => {
          await labBitir(test.id);
          hapticSuccess();
          track('lab_finished', { gozlem_sayisi: test.gozlemler.length });
        },
      },
    ]);
  };

  const sil = (test: LabTesti) => {
    Alert.alert('Test silinsin mi?', 'Bu testin gözlemleri ve kalibrasyona katkısı kaldırılır.', [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Sil', style: 'destructive', onPress: () => { hapticLight(); labSil(test.id); } },
    ]);
  };

  // ── Aktif test kartı ──
  const aktifParfum = aktif ? getParfumById(aktif.parfumId) : undefined;
  const gecen = aktif ? gecenSaat(aktif) : 0;
  const sonraki = aktif ? sonrakiKontrol(aktif) : null;

  const aktifKart = aktif && aktifParfum ? (
    <Card style={{ marginTop: Spacing.lg }}>
      <View style={styles.inline}>
        <Bottle parfum={aktifParfum} size={44} />
        <View style={{ flex: 1 }}>
          <T variant="overline" color="accent">Açık test</T>
          <T variant="h3" numberOfLines={1}>{aktifParfum.isim}</T>
          <T variant="small" color="muted">
            {aktif.fisSayisi} fıs · {aktif.uygulamaYerleri.map(y => YER_AD[y]).join(', ')} · {ORTAM_AD[aktif.ortam]}
          </T>
        </View>
      </View>

      <View style={[styles.sayac, { backgroundColor: c.surfaceAlt }]}>
        <View style={{ flex: 1 }}>
          <T variant="overline" color="subtle">Sıkıştan beri</T>
          <T variant="h2">{sureMetni(gecen)}</T>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <T variant="overline" color="subtle">Sıradaki kontrol</T>
          <T variant="bodyStrong">
            {sonraki ? (sonraki.gecti ? 'şimdi' : `${sonraki.saat}. saat`) : 'tamamlandı'}
          </T>
        </View>
      </View>

      <Divider style={{ marginVertical: Spacing.lg }} />
      <T variant="smallStrong">Şu an kokuyu ne kadar hissediyorsunuz?</T>
      <T variant="small" color="muted" style={{ marginTop: 2 }}>
        Kaydedilecek saat: {sureMetni(Math.round(gecen * 2) / 2)}
      </T>
      <View style={styles.seviyeler}>
        {SEVIYELER.map(s => (
          <Pressable
            key={s.value}
            onPress={() => gozlemGir(s.value)}
            style={({ pressed }) => [styles.seviye, { borderColor: c.border, backgroundColor: pressed ? c.accentSoft : c.surface }]}
          >
            <T variant="h3" color={s.value === 0 ? 'subtle' : 'accent'}>{s.value}</T>
            <T variant="small" color="muted" align="center" numberOfLines={2}>{s.label}</T>
          </Pressable>
        ))}
      </View>
      <Pressable onPress={() => { hapticLight(); setFarkEtti(v => !v); }} style={[styles.farkEtti, { borderColor: farkEtti ? c.accent : c.border, backgroundColor: farkEtti ? c.accentSoft : 'transparent' }]}>
        <Ionicons name={farkEtti ? 'checkbox-outline' : 'square-outline'} size={18} color={farkEtti ? c.accent : c.inkMuted} />
        <View style={{ flex: 1 }}>
          <T variant="smallStrong">Başkası kokuyu fark etti</T>
          <T variant="small" color="muted">Kendi burnunuz alışır; başkası fark ettiyse koku hâlâ duruyordur.</T>
        </View>
      </Pressable>

      {aktif.gozlemler.length ? (
        <>
          <Divider style={{ marginVertical: Spacing.lg }} />
          <T variant="smallStrong" style={{ marginBottom: Spacing.sm }}>Gözlemleriniz</T>
          <LabCurve seriler={[{ etiket: aktifParfum.isim, renk: c.accent, noktalar: labEgrisi(aktif) }]} maxSaat={Math.max(...LAB_KONTROL_SAATLERI)} />
          <View style={styles.cipler}>
            {aktif.gozlemler.map(o => (
              <Chip key={o.saat} label={`${sureMetni(o.saat)} · ${SEVIYELER[o.seviye].label}${o.baskasiFarkEtti ? ' · fark edildi' : ''}`} />
            ))}
          </View>
        </>
      ) : null}

      <View style={{ flexDirection: 'row', gap: Spacing.sm, marginTop: Spacing.lg }}>
        <Button label="Testi bitir" variant="secondary" icon="checkmark" onPress={() => bitir(aktif)} style={{ flex: 1 }} />
        <Button label="Sil" variant="ghost" onPress={() => sil(aktif)} />
      </View>
    </Card>
  ) : null;

  // ── Premium: iki eğriyi üst üste karşılaştırma ──
  const karsilastirilabilir = useMemo(() => {
    const ids = [...new Set(bitenler.filter(labKalibrasyonaUygun).map(t => t.parfumId))];
    return ids.map(id => getParfumById(id)).filter((p): p is Parfum => !!p);
  }, [bitenler, getParfumById]);

  const seriler: LabSeri[] = useMemo(() => {
    const renkler = [c.accent, c.ink];
    return karsilastir.slice(0, 2).map((id, i) => {
      const test = bitenler.find(t => t.parfumId === id)!;
      return { etiket: getParfumById(id)?.isim ?? '', renk: renkler[i], noktalar: labEgrisi(test) };
    });
  }, [karsilastir, bitenler, getParfumById, c.accent, c.ink]);

  const fisKarsilastirmalari = useMemo(
    () => karsilastirilabilir
      .map(p => ({ parfum: p, satirlar: labFisKarsilastirmasi(labTestleri, p.id) }))
      .filter(x => x.satirlar.length >= 2),
    [karsilastirilabilir, labTestleri],
  );

  const karsilastirmaIcerik = (
    <Card>
      {karsilastirilabilir.length < 2 ? (
        <T variant="body" color="muted">En az iki farklı parfümde tamamlanmış test olunca eğrileri üst üste koyabilirsiniz.</T>
      ) : (
        <>
          <T variant="small" color="muted">İki parfüm seçin; eğriler üst üste gelsin.</T>
          <View style={styles.cipler}>
            {karsilastirilabilir.map(p => (
              <Chip
                key={p.id}
                label={p.isim}
                selected={karsilastir.includes(p.id)}
                onPress={() => {
                  hapticLight();
                  setKarsilastir(prev => prev.includes(p.id) ? prev.filter(x => x !== p.id) : [...prev, p.id].slice(-2));
                }}
              />
            ))}
          </View>
          {seriler.length ? <View style={{ marginTop: Spacing.lg }}><LabCurve seriler={seriler} /></View> : null}
        </>
      )}
    </Card>
  );

  const fisIcerik = (
    <Card style={{ paddingVertical: Spacing.sm }}>
      {fisKarsilastirmalari.length === 0 ? (
        <T variant="body" color="muted" style={{ paddingVertical: Spacing.md }}>
          Aynı parfümü farklı fıs sayısıyla test edince, kaç fısın size yettiğini burada görürsünüz.
        </T>
      ) : fisKarsilastirmalari.map(({ parfum, satirlar }, i) => (
        <View key={parfum.id}>
          {i ? <Divider /> : null}
          <View style={{ paddingVertical: Spacing.md }}>
            <T variant="bodyStrong">{parfum.isim}</T>
            {satirlar.map(s => (
              <View key={s.fisSayisi} style={[styles.inline, { marginTop: 4 }]}>
                <T variant="small" color="muted" style={{ width: 54 }}>{s.fisSayisi} fıs</T>
                <T variant="smallStrong" style={{ flex: 1 }}>{saatMetni(s.kisiselSaat)}</T>
                <T variant="small" color="subtle">{s.testSayisi} test</T>
              </View>
            ))}
          </View>
        </View>
      ))}
    </Card>
  );

  return (
    <Screen>
      <Header title="Teninde Lab" />
      <T variant="h1" style={{ marginTop: Spacing.lg }}>Kalıcılık teniniz kadar</T>
      <T variant="body" color="muted" style={{ marginTop: Spacing.sm }}>
        Parfümü sıkın, gün içinde birkaç kez sorduğumuzu yanıtlayın. Gerçek kalıcılığınız anket tahmininin yerini alsın.
      </T>
      <View style={[styles.not, { backgroundColor: c.surfaceAlt }]}>
        <Ionicons name="information-circle-outline" size={16} color={c.inkMuted} />
        <T variant="small" color="muted" style={{ flex: 1 }}>
          Telefon kokuyu ölçmez; bunlar sizin gözlemlerinizdir. Sonuçlar yaklaşık değerlerdir.
        </T>
      </View>

      {aktifKart}

      {!aktif ? (
        <Card style={{ marginTop: Spacing.lg }} onPress={() => setPicking(true)}>
          <View style={styles.inline}>
            <Ionicons name="flask-outline" size={24} color={c.accent} />
            <View style={{ flex: 1 }}>
              <T variant="h3">Yeni test başlat</T>
              <T variant="small" color="muted">Parfümü seçin, sıkın; 1./3./6./9. saatte soracağız.</T>
            </View>
            <Ionicons name="chevron-forward" size={18} color={c.inkSubtle} />
          </View>
        </Card>
      ) : null}

      {/* Parfüm başına sonuç */}
      {ozet.length ? (
        <Section title="Sizdeki kalıcılık">
          <Card style={{ paddingVertical: Spacing.sm }}>
            {ozet.map((o, i) => (
              <View key={o.parfumId}>
                {i ? <Divider /> : null}
                <PerfumeRow
                  parfum={o.parfum}
                  subtitle={`Sizde ${o.altSinir ? 'en az ' : ''}${saatMetni(o.kisiselSaat)} · motor tahmini ${saatMetni(o.beklenenSaat)}`}
                  onPress={() => router.push(`/parfum/${o.parfumId}`)}
                  right={
                    <T variant="smallStrong" color={o.fark >= 0 ? 'accent' : 'muted'}>
                      {o.fark > 0 ? '+' : ''}{String(Math.round(o.fark * 10) / 10).replace('.', ',')} sa
                    </T>
                  }
                />
              </View>
            ))}
          </Card>
          <T variant="small" color="subtle" style={{ marginTop: Spacing.sm }}>
            Bu sonuçlar önerilerinizdeki ten tahminini düzeltir. Ayrıntı: Sizden öğrendiklerim.
          </T>
        </Section>
      ) : null}

      {/* Premium: eğri karşılaştırma */}
      <Section title="Eğrileri karşılaştır">
        {isPremium ? karsilastirmaIcerik : (
          <LockedFeatureOverlay onUnlock={() => setPaywallVisible(true)} title="Karşılaştırma Premium'da" subtitle="İki parfümün eğrisi üst üste">
            <Card>
              <T variant="body" color="muted">İki parfüm seçin; eğriler üst üste gelsin.</T>
              <View style={{ marginTop: Spacing.lg }}>
                <LabCurve seriler={[
                  { etiket: 'A', renk: c.accent, noktalar: [{ saat: 0, seviye: 4 }, { saat: 3, seviye: 3 }, { saat: 6, seviye: 2 }, { saat: 9, seviye: 1 }] },
                  { etiket: 'B', renk: c.ink, noktalar: [{ saat: 0, seviye: 4 }, { saat: 3, seviye: 2 }, { saat: 6, seviye: 1 }, { saat: 9, seviye: 0 }] },
                ]} />
              </View>
            </Card>
          </LockedFeatureOverlay>
        )}
      </Section>

      {/* Premium: fıs sayısı karşılaştırması */}
      <Section title="Kaç fıs size yetiyor?">
        {isPremium ? fisIcerik : (
          <Pressable onPress={() => requirePremium()}>
            <View pointerEvents="none">
              <Card>
                <View style={styles.inline}>
                  <Ionicons name="lock-closed-outline" size={16} color={c.accent} />
                  <T variant="body" style={{ flex: 1 }}>
                    {"Aynı parfümün 2 fısla ve 5 fısla sizde kaç saat kaldığını Premium'da karşılaştırın."}
                  </T>
                </View>
              </Card>
            </View>
          </Pressable>
        )}
      </Section>

      {/* Tamamlanan testler */}
      <Section title="Tamamlanan testler">
        {bitenler.length === 0 ? (
          <EmptyState icon="flask-outline" title="Henüz test yok" body="İlk testinizi başlatın; birkaç saat içinde kendi kalıcılık eğrinizi görün." />
        ) : (
          bitenler.map(t => {
            const p = getParfumById(t.parfumId);
            if (!p) return null;
            const saat = kisiselKalicilikSaati(t);
            const altSinir = kalicilikAltSinirMi(t);
            return (
              <Card key={t.id} style={{ marginBottom: Spacing.md }}>
                <View style={styles.inline}>
                  <Bottle parfum={p} size={36} />
                  <View style={{ flex: 1 }}>
                    <T variant="overline" caps={brandCaps(p)} color="subtle">{p.marka}</T>
                    <T variant="bodyStrong" numberOfLines={1}>{p.isim}</T>
                    <T variant="small" color="muted">
                      {new Date(t.baslangic).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' })} · {t.fisSayisi} fıs · {ORTAM_AD[t.ortam]}
                    </T>
                  </View>
                  <T variant="smallStrong" color="accent">{saat !== null ? `${altSinir ? 'en az ' : ''}${saatMetni(saat)}` : '—'}</T>
                </View>
                {t.gozlemler.length > 1 ? (
                  <View style={{ marginTop: Spacing.md }}>
                    <LabCurve seriler={[{ etiket: p.isim, renk: c.accent, noktalar: labEgrisi(t) }]} />
                  </View>
                ) : null}
                {!labKalibrasyonaUygun(t) ? (
                  <T variant="small" color="subtle" style={{ marginTop: Spacing.sm }}>
                    {t.uygulamaYerleri.every(y => y === 'kiyafet')
                      ? 'Yalnızca kıyafete sıkıldığı için ten kalibrasyonuna katılmıyor.'
                      : 'En az iki gözlem gerektiği için ten kalibrasyonuna katılmıyor.'}
                  </T>
                ) : null}
                <Pressable onPress={() => sil(t)} hitSlop={8} style={{ alignSelf: 'flex-start', marginTop: Spacing.sm }}>
                  <T variant="small" color="muted">Sil</T>
                </Pressable>
              </Card>
            );
          })
        )}
      </Section>

      <PerfumePicker
        visible={picking}
        onClose={() => setPicking(false)}
        title="Hangi parfümü test ediyorsunuz?"
        onSelect={p => { setPicking(false); setBaslatilacak(p); }}
      />
      <LabStartSheet visible={!!baslatilacak} parfum={baslatilacak} onClose={() => setBaslatilacak(undefined)} onStart={baslat} />
      <PaywallScreen visible={paywallVisible} onClose={() => setPaywallVisible(false)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  inline: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  not: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, marginTop: Spacing.lg, padding: Spacing.md, borderRadius: BorderRadius.md },
  sayac: { flexDirection: 'row', alignItems: 'center', marginTop: Spacing.lg, padding: Spacing.md, borderRadius: BorderRadius.md },
  seviyeler: { flexDirection: 'row', gap: 6, marginTop: Spacing.md },
  seviye: { flex: 1, alignItems: 'center', gap: 2, paddingVertical: Spacing.md, paddingHorizontal: 2, borderRadius: BorderRadius.md, borderWidth: StyleSheet.hairlineWidth },
  farkEtti: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, marginTop: Spacing.md, padding: Spacing.md, borderRadius: BorderRadius.md, borderWidth: StyleSheet.hairlineWidth },
  cipler: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, marginTop: Spacing.md },
});
