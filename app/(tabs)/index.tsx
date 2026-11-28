/**
 * TENİNDE — Bugün (ana sayfa) — günlük alışkanlığın merkezi
 *
 * Akış:
 *  1. Başlık: tarih · hava, selamlama, seri rozeti, Koku Danışmanı
 *  2. "İlk adımlar" (components/today/FirstSteps) — uygulamayı yaparak tanıtır; bitince ya da "Gizle" ile kaybolur
 *  3. Kahraman kart: etkinlik seçimi (iş / buluşma / özel gün…) kartın içinde + günün seçimi (engine/daily → gununSecimi,
 *     dolap varsa dolaptan). Kayıt yapılınca "Bugünün kokusu" kartına dönüşür.
 *  4. "Günün ritmi" (components/today/DayRhythm): sabah kaydet → gün içi Lab → akşam değerlendirme
 *  5. Seri + koruma hakkı (engine/streak) ve bu ayın özeti → aylık rapor
 *  6. "Tenindekiler" vitrini: tüm araçlar yatay vitrinde, bağlama uygun olanlar önde (constants/tools → vitrinSirasi; "Tümü" → Tenindekiler sekmesi)
 *  7. Keşfetmeye değer · Son baktıklarınız
 */
import { FeatureTile } from '@/components/tenindekiler/FeatureTile';
import { Button, Card, IconButton, Screen, Section, T, useTheme } from '@/components/kit';
import { ContextQuestion } from '@/components/ProfileCompletion';
import { Bottle, brandCaps, PerfumeTile } from '@/components/kit/perfume';
import { PerfumePicker } from '@/components/kit/PerfumePicker';
import { PaywallScreen } from '@/components/paywall';
import { BorderRadius, Spacing } from '@/constants/theme';
import { vitrinSirasi } from '@/constants/tools';
import { useApp } from '@/context/AppContext';
import { aylikRapor, AY_ADLARI, ETKINLIK_ETIKET, getEffectivePH, gununSecimi, seriDurumu } from '@/engine';
import { usePremiumGate } from '@/hooks/use-premium-gate';
import { track } from '@/services/analytics';
import { getDailyPicks, greeting } from '@/services/dailyRecommendation';
import { getTryList, loadNotificationPreferences, loadTodayPlan, saveTodayPlan, TryItem } from '@/services/storage';
import { bildirimleriAc } from '@/services/notifications';
import { kisisellikYuzdesi, rehberAdimlari, rehberGorunur, RehberYolu } from '@/services/guidePlan';
import { profilDoluluk } from '@/constants/questions';
import { DayRhythm } from '@/components/today/DayRhythm';
import { FirstSteps } from '@/components/today/FirstSteps';
import { fetchWeather, WeatherResult } from '@/services/weather';
import { setWidgetTodayPick, updateWidget } from '@/services/widget';
import { Etkinlik } from '@/types';
import { toLocalDateKey } from '@/utils/date';
import { hapticLight, hapticSuccess } from '@/utils/haptics';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useDeferredValue, useEffect, useMemo, useState } from 'react';
import { Alert, InteractionManager, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

const formatDate = (d = new Date()) => d.toLocaleDateString('tr-TR', { weekday: 'long', day: 'numeric', month: 'long' });
const ETKINLIKLER: Etkinlik[] = ['gunluk', 'is', 'bulusma', 'ozel', 'spor', 'ev'];

export default function TodayScreen() {
  const router = useRouter();
  const c = useTheme();
  const {
    parfumler, preferences, favorites, todaySotd, streakData, sotdHistory, performanceLogs,
    selectTodaysSotd, getParfumById, getRecentlyViewedParfums, wardrobeParfums, zevk, recordSkip, labTestleri,
    ogrenme, rehber, rehberGuncelle } = useApp();
  const { isPremium, requirePremium, paywallVisible, setPaywallVisible } = usePremiumGate();
  const [weather, setWeather] = useState<WeatherResult | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  // Çip anında seçili görünür (secili); ağır puanlama ertelenmiş değerle (etkinlik) arkada yapılır
  const [secili, setEtkinlik] = useState<Etkinlik>('gunluk');
  const etkinlik = useDeferredValue(secili);
  // "Başka" ile geçilenler (kimlikle tutulur: geçilen parfümün puanı düştüğü için sıra değişse de atlama olmaz)
  const [gecilen, setGecilen] = useState<string[]>([]);
  // Mağaza modu listesi: rehberin "parfümü yok" yolu bunu izler (ekrana her dönüşte tazelenir)
  const [denenecekler, setDenenecekler] = useState<TryItem[]>([]);
  useFocusEffect(useCallback(() => { getTryList().then(setDenenecekler); }, []));
  // Bildirimler kapalıysa "Günün ritmi" altında davet (kapatılırsa yalnızca bu oturum için gizlenir)
  const [bildirimAcik, setBildirimAcik] = useState<boolean | null>(null);
  const [davetKapali, setDavetKapali] = useState(false);
  useFocusEffect(useCallback(() => { loadNotificationPreferences().then(p => setBildirimAcik(p.enabled)); }, []));
  const bildirimDavet = async () => {
    const sonuc = await bildirimleriAc();
    track('notifications_prompt', { sonuc, yer: 'bugun' });
    if (sonuc === 'acildi') { hapticSuccess(); setBildirimAcik(true); }
  };

  const load = useCallback(async () => setWeather(await fetchWeather()), []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { loadTodayPlan().then(p => p && setEtkinlik(p.etkinlik)); }, []);

  const w = weather?.ok ? weather.data : null;
  const bugun = toLocalDateKey();
  const dolaptan = wardrobeParfums.length > 0;

  // Günün seçimi: dolap varsa dolaptan, yoksa katalogdan
  const secimler = useMemo(() => {
    const adaylar = dolaptan ? wardrobeParfums : parfumler.slice();
    return gununSecimi({
      adaylar,
      prefs: preferences,
      ph: getEffectivePH(preferences),
      etkinlik,
      hava: w ? { sicaklik: w.temperature, nem: w.humidity } : null,
      gecmis: sotdHistory.map(s => ({ parfumId: s.parfumId, date: s.date })),
      zevk: zevk,
      dolaptan,
    }).slice(0, dolaptan ? Math.min(5, wardrobeParfums.length) : 5);
  }, [dolaptan, wardrobeParfums, parfumler, preferences, etkinlik, w, sotdHistory, zevk]);

  useEffect(() => { setGecilen([]); }, [etkinlik, dolaptan]);
  const kalan = secimler.filter(s => !gecilen.includes(s.parfum.id));
  const oneri = kalan[0] ?? secimler[0] ?? null;
  const baska = () => {
    if (!oneri) return;
    hapticLight();
    recordSkip(oneri.parfum.id, etkinlik); // öğrenen motor için zayıf olumsuz sinyal
    // Hepsi geçildiyse baştan başla
    setGecilen(g => (kalan.length <= 1 ? [] : [...g, oneri.parfum.id]));
  };

  // Widget, Bugün ekranında gösterilen öneriyi göstersin (hava + etkinlik + "Başka" dahil)
  // 7 günlük widget planı puanlamayı 7 kez daha çalıştırır: dokunuşları kilitlemesin diye kısa beklemeyle yapılır
  useEffect(() => {
    let is: { cancel: () => void } | null = null;
    // Dokunuşlar/animasyonlar bittikten sonra çalışsın (InteractionManager): JS'i kilitleyip geçişleri yavaşlatmasın
    const zamanlayici = setTimeout(() => { is = InteractionManager.runAfterInteractions(() => {
    setWidgetTodayPick(oneri ? { parfum: oneri.parfum, gerekce: oneri.gerekceler[0] ?? 'Teninize ve gününüze göre seçildi.' } : null, bugun);
    updateWidget({
      prefs: preferences,
      ph: getEffectivePH(preferences),
      dolap: wardrobeParfums,
      katalog: parfumler,
      zevk: zevk,
      gecmis: sotdHistory.map(s => ({ parfumId: s.parfumId, date: s.date })),
      seri: streakData.currentStreak,
      seriTarih: streakData.lastSOTDDate,
    });
    }); }, 1200);
    return () => { clearTimeout(zamanlayici); is?.cancel(); };
  }, [oneri, bugun, preferences, wardrobeParfums, parfumler, sotdHistory, streakData, zevk]);

  const picks = useMemo(() => getDailyPicks(parfumler, preferences, favorites, w, 3), [parfumler, preferences, favorites, w]);
  const sotd = todaySotd ? getParfumById(todaySotd.parfumId) : undefined;
  const recent = getRecentlyViewedParfums().slice(0, 8);
  const name = preferences.userName?.trim();
  const seri = seriDurumu(streakData, bugun);
  const hak = streakData.korumaYenilenme ? (streakData.korumaHakki ?? 0) : 1;

  const now = new Date();
  const labAcik = labTestleri.some(t => !t.bitti);
  const araclar = vitrinSirasi({
    dolapDolu: dolaptan,
    bugunKayitVar: !!todaySotd,
    saat: now.getHours(),
    ayinGunu: now.getDate(),
    ayGunSayisi: new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate(),
    labAcik,
  });
  const rapor = useMemo(
    () => aylikRapor(now.getFullYear(), now.getMonth() + 1, sotdHistory.map(s => ({ parfumId: s.parfumId, date: s.date })), performanceLogs, parfumler),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sotdHistory, performanceLogs, parfumler],
  );

  const labBugun = labTestleri.some(t => toLocalDateKey(new Date(t.baslangic)) === bugun);
  const aksamBugun = performanceLogs.some(l => l.date === bugun);
  const labAc = () => router.push(labAcik ? '/lab' : sotd ? { pathname: '/lab', params: { baslat: sotd.id } } : '/lab');
  const dolabaGit = () => router.push({ pathname: '/(tabs)/favorites', params: { sekme: 'dolap' } });

  // Başlangıç rehberi (services/guidePlan): iki yol, ertelenebilir, zamana duyarlı adımlar
  const rehberAdim = rehberAdimlari({
    rehber, bugun, saat: now.getHours(),
    dolapSayisi: wardrobeParfums.length,
    kayitSayisi: sotdHistory.length,
    bugunKayitVar: !!todaySotd,
    aksamKayitSayisi: performanceLogs.length,
    labSayisi: labTestleri.length,
    denenecekSayisi: denenecekler.length,
    denenmisSayisi: denenecekler.filter(t => t.denendi).length,
  });
  const rehberGoster = rehberGorunur(rehber, rehberAdim, bugun);
  const kisisellik = kisisellikYuzdesi(profilDoluluk(preferences).yuzde, ogrenme.guven);
  const adimAc = (id: string) => {
    track('guide_step_open', { adim: id });
    const yollar: Record<string, () => void> = {
      dolap: dolabaGit,
      kayit: () => setPickerOpen(true),
      lab: labAc,
      aksam: () => router.push('/diary'),
      denenecek: () => router.push('/store'),
      magaza: () => router.push('/store'),
      benzer: () => router.push('/similar'),
      danisman: () => router.push('/advisor'),
    };
    yollar[id]?.();
  };
  const adimErtele = (id: string) => { rehberGuncelle({ ertelenen: { ...rehber.ertelenen, [id]: bugun } }); track('guide_step_later', { adim: id }); };
  const yolSec = (yol: RehberYolu) => { hapticLight(); rehberGuncelle({ yol }); track('guide_path', { yol, yer: 'bugun' }); };
  // "Gizle" yalnızca bu oturum için: kaydedilmez, uygulama yeniden açılınca kart geri gelir
  const rehberGizle = () => { hapticLight(); rehberGuncelle({ gizli: true }); track('guide_hidden'); };

  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  const chooseEtkinlik = (e: Etkinlik) => {
    hapticLight();
    setEtkinlik(e);
    saveTodayPlan(e);
    track('today_plan', { etkinlik: e });
  };

  const wear = async (parfumId: string, kaynak: string) => {
    const { korumaKullanildi } = await selectTodaysSotd(parfumId, w ? { temp: w.temperature, condition: w.condition, city: w.city } : undefined, secili);
    hapticSuccess();
    track('sotd_logged', { kaynak, dolaptan });
    if (korumaKullanildi) Alert.alert('Seriniz korundu', 'Dün kayıt yoktu; haftalık seri koruma hakkınız kullanıldı. Hakkınız pazartesi yenilenir.');
  };

  return (
    <Screen refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.accent} />}>
      {/* Başlık */}
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <T variant="overline" color="subtle">{formatDate()}{w ? ` · ${w.temperature}°C` : ''}</T>
          <T variant="h1" style={{ marginTop: 4 }}>{greeting()}{name ? `, ${name}` : ''}</T>
        </View>
        <View style={styles.headerRight}>
          {seri.gunler > 0 ? (
            <Pressable onPress={() => router.push('/diary')} hitSlop={6} style={[styles.seriRozet, { backgroundColor: c.accentSoft }]} accessibilityLabel={`${seri.gunler} günlük seri`}>
              <Ionicons name="flame" size={14} color={c.accent} />
              <T variant="smallStrong" color="accent">{seri.gunler}</T>
            </Pressable>
          ) : null}
          <IconButton name="chatbubble-ellipses-outline" filled onPress={() => router.push('/advisor')} accessibilityLabel="Koku Danışmanı" />
        </View>
      </View>

      {/* Hava alınamadıysa tek satır */}
      {w === null && weather && !weather.ok ? (
        <Pressable onPress={load} style={[styles.inline, { marginTop: Spacing.sm }]} hitSlop={8}>
          <Ionicons name={weather.reason === 'permission' ? 'location-outline' : 'cloud-offline-outline'} size={14} color={c.inkSubtle} />
          <T variant="small" color="subtle">{weather.reason === 'permission' ? 'Havaya göre öneri için konum izni verin' : 'Hava alınamadı · yenilemek için dokunun'}</T>
        </Pressable>
      ) : null}

      {/* İlk adımlar — uygulamayı yaparak tanıtır */}
      {rehberGoster ? (
        <View style={{ marginTop: Spacing.xl }}>
          <FirstSteps adimlar={rehberAdim} yol={rehber.yol} kisisellik={kisisellik} onAdim={adimAc} onSonra={adimErtele} onYol={yolSec} onGizle={rehberGizle} />
        </View>
      ) : null}

      {/* Kahraman kart: bugünün kokusu ya da bugün için önerimiz */}
      {sotd ? (
        <Pressable onPress={() => router.push(`/parfum/${sotd.id}`)} style={({ pressed }) => [styles.hero, { backgroundColor: c.accentSoft, opacity: pressed ? 0.95 : 1 }]}>
          <View style={styles.heroBas}>
            <View style={styles.inline}><Ionicons name="checkmark-circle" size={15} color={c.accent} /><T variant="overline" color="accent">Bugünün kokusu</T></View>
            <Pressable onPress={() => setPickerOpen(true)} hitSlop={10}><T variant="smallStrong" color="accent">Değiştir</T></Pressable>
          </View>
          <View style={[styles.row, { marginTop: Spacing.lg }]}>
            <View style={[styles.heroArt, { backgroundColor: c.surface }]}><Bottle parfum={sotd} size={70} /></View>
            <View style={{ flex: 1 }}>
              <T variant="overline" caps={brandCaps(sotd)} color="subtle">{sotd.marka}</T>
              <T variant="h2" numberOfLines={2} style={{ marginTop: 2 }}>{sotd.isim}</T>
              <T variant="small" color="muted" style={{ marginTop: Spacing.sm }}>Kaydedildi. Akşam ne kadar kaldığını sorarız.</T>
            </View>
          </View>
          {/* Kalıcılık testinin tek doğru anı sıkış anı: bugün test yoksa burada teklif edilir */}
          {!labBugun && !labAcik ? (
            <Pressable onPress={labAc} style={[styles.invite, { backgroundColor: c.surface }]} accessibilityRole="button">
              <Ionicons name="flask-outline" size={18} color={c.accent} />
              <View style={{ flex: 1 }}>
                <T variant="smallStrong">Kalıcılık testi başlatın</T>
                <T variant="small" color="muted">Bugün sizde kaç saat kalacak? 1, 3, 6 ve 9. saatte sorarız.</T>
              </View>
              <Ionicons name="chevron-forward" size={16} color={c.accent} />
            </Pressable>
          ) : labAcik ? (
            <Pressable onPress={labAc} style={[styles.invite, { backgroundColor: c.surface }]} accessibilityRole="button">
              <Ionicons name="flask" size={18} color={c.accent} />
              <T variant="smallStrong" style={{ flex: 1 }}>Lab testiniz açık · gözlem girin</T>
              <Ionicons name="chevron-forward" size={16} color={c.accent} />
            </Pressable>
          ) : null}
        </Pressable>
      ) : oneri ? (
        <View style={[styles.hero, { backgroundColor: c.accentSoft }]}>
          <T variant="overline" color="accent">{dolaptan ? 'Dolabınızdan bugün için' : 'Bugün için önerimiz'}</T>
          {/* Altı etkinlik kartın içine tam sığar: 3 + 3 eşit genişlikte (kaydırma / kesik çip yok) */}
          <View style={styles.etkinlikIzgara}>
            {ETKINLIKLER.map(e => {
              const secik = secili === e;
              return (
                <Pressable
                  key={e}
                  onPress={() => chooseEtkinlik(e)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: secik }}
                  style={[styles.etkinlik, { backgroundColor: secik ? c.ink : c.surface }]}
                >
                  <Ionicons name={ETKINLIK_ETIKET[e].icon as any} size={14} color={secik ? c.bg : c.inkMuted} />
                  <T variant="smallStrong" numberOfLines={1} style={{ color: secik ? c.bg : c.ink }}>{ETKINLIK_ETIKET[e].label}</T>
                </Pressable>
              );
            })}
          </View>
          <Pressable onPress={() => router.push(`/parfum/${oneri.parfum.id}`)} style={[styles.row, { marginTop: Spacing.lg }]}>
            <View style={[styles.heroArt, { backgroundColor: c.surface }]}><Bottle parfum={oneri.parfum} size={70} /></View>
            <View style={{ flex: 1 }}>
              <T variant="overline" caps={brandCaps(oneri.parfum)} color="subtle">{oneri.parfum.marka}</T>
              <T variant="h2" numberOfLines={2} style={{ marginTop: 2 }}>{oneri.parfum.isim}</T>
              <View style={[styles.inline, { marginTop: Spacing.sm }]}>
                <T variant="h3" color="accent">%{oneri.puan}</T>
                <T variant="small" color="muted">bugüne uygun</T>
              </View>
            </View>
          </Pressable>
          <View style={{ marginTop: Spacing.lg, gap: 6 }}>
            {oneri.gerekceler.slice(0, 2).map(g => (
              <View key={g} style={styles.reason}><View style={[styles.dot, { backgroundColor: c.accent }]} /><T variant="body" style={{ flex: 1 }}>{g}</T></View>
            ))}
          </View>
          <View style={{ flexDirection: 'row', gap: Spacing.sm, marginTop: Spacing.lg }}>
            <Button label="Bunu sıkacağım" icon="checkmark" onPress={() => wear(oneri.parfum.id, dolaptan ? 'oneri_dolap' : 'oneri_katalog')} style={{ flex: 1 }} />
            {secimler.length > 1 ? <Button label="Başka" icon="refresh" variant="secondary" onPress={baska} /> : null}
          </View>
          <Pressable onPress={() => setPickerOpen(true)} hitSlop={8} style={{ marginTop: Spacing.md, alignSelf: 'center' }}>
            <T variant="smallStrong" color="muted">Başka bir parfüm sıktım</T>
          </Pressable>
          {!dolaptan ? (
            <Pressable onPress={dolabaGit} style={[styles.invite, { backgroundColor: c.surface }]}>
              <Ionicons name="file-tray-stacked-outline" size={18} color={c.accent} />
              <T variant="small" style={{ flex: 1 }}>Dolabınızı oluşturun; öneriler sahip olduğunuz parfümlerden gelsin.</T>
              <Ionicons name="chevron-forward" size={16} color={c.accent} />
            </Pressable>
          ) : null}
        </View>
      ) : null}
      {/* Kayıt yapıldığı an doğru an: "nereye sıktınız?" profili tamamlar */}
      {sotd ? <ContextQuestion id="uygulama" title="Parfümü genelde nereye sıkıyorsunuz?" style={{ marginTop: Spacing.sm }} /> : null}

      {/* Günün ritmi */}
      <T variant="overline" color="subtle" style={{ marginTop: Spacing['2xl'] }}>Günün ritmi</T>
      <DayRhythm
        adimlar={[
          { id: 'sabah', zaman: 'Sabah', baslik: sotd ? 'Kaydedildi' : 'Seç ve kaydet', icon: 'sunny-outline', tamam: !!sotd, onPress: () => (sotd ? router.push(`/parfum/${sotd.id}`) : setPickerOpen(true)) },
          { id: 'gun', zaman: 'Gün içi', baslik: labAcik ? 'Lab gözlemi' : labBugun ? 'Lab tamam' : 'Lab testi', icon: 'flask-outline', tamam: labBugun && !labAcik, onPress: labAc },
          { id: 'aksam', zaman: 'Akşam', baslik: aksamBugun ? 'Değerlendirildi' : 'Ne kadar kaldı?', icon: 'moon-outline', tamam: aksamBugun, onPress: () => router.push('/diary') },
        ]}
      />

      {bildirimAcik === false && !davetKapali ? (
        <View style={[styles.davet, { backgroundColor: c.surface, borderColor: c.border }]}>
          <View style={[styles.davetSimge, { backgroundColor: c.accentSoft }]}><Ionicons name="notifications-outline" size={18} color={c.accent} /></View>
          <Pressable onPress={bildirimDavet} style={{ flex: 1 }} accessibilityRole="button">
            <T variant="smallStrong">Bildirimleri açın</T>
            <T variant="small" color="muted">Sabah önerisini ve akşam sorusunu kaçırmayın; gece hiç göndermeyiz.</T>
          </Pressable>
          <Pressable onPress={() => setDavetKapali(true)} hitSlop={10} accessibilityLabel="Daveti kapat">
            <Ionicons name="close" size={18} color={c.inkSubtle} />
          </Pressable>
        </View>
      ) : null}

      {/* Seri + bu ayın özeti */}
      <Card tone="alt" style={{ marginTop: Spacing.md }}>
        <View style={styles.row}>
          <View style={[styles.streak, { borderColor: c.accent }]}><T variant="h3" color="accent">{seri.gunler}</T></View>
          <View style={{ flex: 1 }}>
            <T variant="bodyStrong">{seri.gunler ? `${seri.gunler} günlük seri` : 'Seri başlatın'}</T>
            <T variant="small" color="muted">
              {todaySotd
                ? `Bugün kaydedildi · en uzun ${streakData.longestStreak} gün`
                : seri.kurtarilabilir
                  ? 'Dün kayıt yoktu; bugün kaydederseniz koruma hakkınız serinizi kurtarır.'
                  : seri.riskte
                    ? 'Bugün kaydetmezseniz seri sıfırlanır.'
                    : 'Her gün ne sıktığınızı kaydedin.'}
            </T>
          </View>
          <View style={{ alignItems: 'center' }}>
            <Ionicons name={hak > 0 ? 'shield-checkmark-outline' : 'shield-outline'} size={20} color={hak > 0 ? c.accent : c.inkSubtle} />
            <T variant="small" color="subtle">{hak} hak</T>
          </View>
        </View>
        {rapor.toplamGun > 0 ? (
          <Pressable onPress={() => router.push('/report')} style={[styles.month, { borderTopColor: c.border }]}>
            <Ionicons name="analytics-outline" size={16} color={c.accent} />
            <T variant="small" style={{ flex: 1 }} numberOfLines={1}>
              {AY_ADLARI[now.getMonth()]}: {rapor.toplamGun} gün, {rapor.farkliParfum} parfüm{rapor.enCok[0] ? ` · en çok ${rapor.enCok[0].parfum.isim}` : ''}
            </T>
            <T variant="smallStrong" color="accent">Rapor</T>
          </Pressable>
        ) : null}
      </Card>

      {/* Tenindekiler vitrini: tüm özellikler, bağlama uygun olanlar önde */}
      <Section title="Tenindekiler" action="Tümü" onAction={() => router.push('/(tabs)/tenindekiler')}>
        <T variant="small" color="muted" style={{ marginTop: -Spacing.sm, marginBottom: Spacing.md }}>Teninizi ölçün, karar verin, paylaşın.</T>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: Spacing.sm, paddingHorizontal: Spacing.lg }} style={{ marginHorizontal: -Spacing.lg }}>
          {araclar.map(t => (
            <FeatureTile
              key={t.id}
              tool={t}
              kilitli={t.premium && !isPremium}
              onPress={() => (t.premium ? requirePremium(() => router.push(t.route as any)) : router.push(t.route as any))}
              style={{ width: 156 }}
            />
          ))}
        </ScrollView>
      </Section>

      {/* Keşfetmeye değer (katalog) */}
      <Section title={dolaptan ? 'Keşfetmeye değer' : 'Bugün için seçtiklerimiz'} action="Tümü" onAction={() => router.push('/(tabs)/parfums')}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: Spacing.md, paddingHorizontal: Spacing.lg }} style={{ marginHorizontal: -Spacing.lg }}>
          {picks.map(p => (
            <View key={p.parfum.id} style={{ width: 160 }}>
              <PerfumeTile parfum={p.parfum} width={160} badge={`%${p.matchPercentage}`} onPress={() => router.push(`/parfum/${p.parfum.id}`)} />
              <T variant="small" color="muted" numberOfLines={2} style={{ marginTop: 4 }}>{p.todayReason}</T>
            </View>
          ))}
        </ScrollView>
      </Section>

      {/* Son bakılanlar */}
      {recent.length > 0 ? (
        <Section title="Son baktıklarınız">
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: Spacing.md }}>
            {recent.map(p => <PerfumeTile key={p.id} parfum={p} width={120} onPress={() => router.push(`/parfum/${p.id}`)} />)}
          </ScrollView>
        </Section>
      ) : null}

      <PerfumePicker
        visible={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title="Bugün ne sıktınız?"
        onSelect={p => wear(p.id, 'secici')}
      />
      <PaywallScreen visible={paywallVisible} onClose={() => setPaywallVisible(false)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'flex-end', paddingTop: Spacing.lg },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  seriRozet: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: BorderRadius.full },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.base },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  etkinlikIzgara: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, marginTop: Spacing.md },
  etkinlik: { width: '31.5%', flexGrow: 1, height: 38, borderRadius: BorderRadius.full, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: Spacing.sm },
  hero: { marginTop: Spacing.xl, borderRadius: BorderRadius['2xl'], padding: Spacing.xl },
  heroBas: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  heroArt: { width: 100, height: 124, borderRadius: BorderRadius.lg, alignItems: 'center', justifyContent: 'center' },
  reason: { flexDirection: 'row', gap: Spacing.md },
  dot: { width: 5, height: 5, borderRadius: 3, marginTop: 9 },
  invite: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, marginTop: Spacing.lg, padding: Spacing.md, borderRadius: BorderRadius.md },
  month: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, marginTop: Spacing.md, paddingTop: Spacing.md, borderTopWidth: StyleSheet.hairlineWidth },
  davet: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, marginTop: Spacing.md, padding: Spacing.md, borderRadius: BorderRadius.md, borderWidth: StyleSheet.hairlineWidth },
  davetSimge: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  streak: { width: 48, height: 48, borderRadius: 24, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
});
