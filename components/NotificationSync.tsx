/**
 * Görünmez bileşen: bildirim planını güncel tutar ve bildirime dokunulunca ilgili ekranı açar.
 *  • Uygulama ön plana geldiğinde ve günün kokusu / dolap / tercih / isim değiştiğinde planı yeniden kurar
 *    (art arda değişiklikleri 1.5 sn bekleyerek tek seferde işler).
 *  • Açık bir Teninde Lab testi varsa kontrol bildirimlerini ("lab_" önekli, plandan ayrı) kurar.
 *  • Dolaptaki bir şişe %15'in altına inince bir kez "azalıyor" bildirimi gönderir.
 *  • Ana ekran widget'ının verisini (önümüzdeki 7 günün seçimi, seri, bugünün kaydı) günceller.
 *  • Ekran gezinmesini anonim analitiğe bildirir.
 */
import { useApp } from '@/context/AppContext';
import { getEffectivePH } from '@/engine';
import { track, trackScreen } from '@/services/analytics';
import { BILDIRIM_YENILE, notifyLowStock, syncLabChecks, syncNotifications } from '@/services/notifications';
import { updateWidget } from '@/services/widget';
import * as Notifications from 'expo-notifications';
import { usePathname, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AppState, DeviceEventEmitter, InteractionManager } from 'react-native';
import { SIKIS_ML } from './wardrobe/WardrobeItemSheet';

export function NotificationSync() {
  const router = useRouter();
  const pathname = usePathname();
  const { isDataLoaded, isOnboardingComplete, parfumler, preferences, wardrobe, wardrobeParfums, sotdHistory, streakData, updateWardrobeItem, zevk, labTestleri } = useApp();
  const zamanlayici = useRef<ReturnType<typeof setTimeout> | null>(null);
  const son = useRef<string>('');
  // Bildirimler yeni açıldığında (izin ekranı, davet, Lab) plan hemen kurulsun
  const [yenile, setYenile] = useState(0);
  useEffect(() => {
    const sub = DeviceEventEmitter.addListener(BILDIRIM_YENILE, () => setYenile(n => n + 1));
    return () => sub.remove();
  }, []);

  // Planı güncelle
  useEffect(() => {
    if (!isDataLoaded || !isOnboardingComplete) return;
    const imza = JSON.stringify([yenile, preferences.userName, preferences.sevilenParfumler, wardrobe.map(w => w.parfumId), sotdHistory[0]?.date, sotdHistory[0]?.parfumId, streakData.currentStreak]);
    // Plan ve widget birkaç günlük puanlama yapar: dokunuşlar/animasyonlar bittikten sonra çalışsın
    const calistir = () => InteractionManager.runAfterInteractions(() => {
      syncNotifications({
        prefs: preferences,
        ph: getEffectivePH(preferences),
        dolap: wardrobeParfums,
        katalog: parfumler,
        zevk: zevk,
        gecmis: sotdHistory.map(s => ({ parfumId: s.parfumId, date: s.date })),
        seri: streakData.currentStreak,
        isim: preferences.userName,
      }).catch(() => {});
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
    });
    if (imza !== son.current) {
      son.current = imza;
      if (zamanlayici.current) clearTimeout(zamanlayici.current);
      zamanlayici.current = setTimeout(calistir, 1500);
    }
    const sub = AppState.addEventListener('change', s => { if (s === 'active') calistir(); });
    return () => sub.remove();
  }, [isDataLoaded, isOnboardingComplete, preferences, wardrobe, wardrobeParfums, parfumler, sotdHistory, streakData, zevk, yenile]);

  // Lab kontrolleri: açık test veya gözlemler değişince yeniden kurulur (plandan bağımsız)
  useEffect(() => {
    if (!isDataLoaded) return;
    syncLabChecks(labTestleri, parfumler).catch(() => {});
  }, [isDataLoaded, labTestleri, parfumler, yenile]);

  // Azalan şişeler
  useEffect(() => {
    wardrobe.forEach(w => {
      if (!w.hacimMl || w.kalanYuzde > 15 || w.azalanBildirildi) return;
      const p = parfumler.find(x => x.id === w.parfumId);
      if (!p) return;
      const sikis = Math.floor(((w.hacimMl * w.kalanYuzde) / 100) / SIKIS_ML);
      notifyLowStock(p, w.kalanYuzde, sikis).then(gonderildi => {
        if (gonderildi) updateWardrobeItem(w.id, { azalanBildirildi: true });
      }).catch(() => {});
    });
  }, [wardrobe, parfumler, updateWardrobeItem]);

  // Bildirime dokununca ilgili ekran
  useEffect(() => {
    const ac = (r: Notifications.NotificationResponse | null) => {
      const data = r?.notification.request.content.data as { url?: string; tur?: string } | undefined;
      if (!data?.url) return;
      track('notification_opened', { tur: data.tur ?? 'bilinmiyor' });
      setTimeout(() => router.push(data.url as any), 300);
    };
    Notifications.getLastNotificationResponseAsync().then(ac).catch(() => {});
    const sub = Notifications.addNotificationResponseReceivedListener(ac);
    return () => sub.remove();
  }, [router]);

  // Ekran analitiği
  useEffect(() => { if (pathname) trackScreen(pathname); }, [pathname]);

  return null;
}
