/**
 * TENİNDE — Bildirim izni (başlangıç akışı: test → "Parfümünüz var mı?" → BU EKRAN → analiz)
 *
 * iOS izin penceresi bir kez sorulur ve reddedilirse bir daha sorulamaz; bu yüzden önce neden istediğimizi
 * anlatırız, kullanıcı "Bildirimleri aç" derse sistem penceresi açılır. Atlanabilir. Bildirimler zaten açıksa
 * bu ekran hiç gösterilmez (baslangic.tsx).
 */
import { Button, IconName, PageTitle, Screen, T, useTheme } from '@/components/kit';
import { BorderRadius, Spacing } from '@/constants/theme';
import { track } from '@/services/analytics';
import { bildirimleriAc } from '@/services/notifications';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';

const FAYDALAR: { icon: IconName; baslik: string; aciklama: string }[] = [
  { icon: 'sunny-outline', baslik: 'Sabah önerisi', aciklama: 'Teninize, havaya ve gününüze göre bugün ne sıkacağınız.' },
  { icon: 'moon-outline', baslik: 'Akşam: ne kadar kaldı?', aciklama: 'İki dokunuşluk soru; uygulama teninizi bununla öğrenir.' },
  { icon: 'flask-outline', baslik: 'Kalıcılık testi kontrolleri', aciklama: 'Test başlattığınızda 1, 3, 6 ve 9. saatte kısa bir soru.' },
];

export default function BildirimIzniScreen() {
  const router = useRouter();
  const c = useTheme();
  const [mesgul, setMesgul] = useState(false);

  const devam = () => router.replace('/ad-loading');
  const ac = async () => {
    setMesgul(true);
    const sonuc = await bildirimleriAc();
    track('notifications_prompt', { sonuc });
    setMesgul(false);
    devam();
  };
  const atla = () => { track('notifications_prompt', { sonuc: 'atlandi' }); devam(); };

  return (
    <Screen
      footer={
        <View style={{ gap: Spacing.sm }}>
          <Button label="Bildirimleri aç" icon="notifications-outline" onPress={ac} loading={mesgul} />
          <Button label="Şimdi değil" variant="ghost" onPress={atla} />
        </View>
      }
    >
      <PageTitle overline="Hatırlatmalar" title="Doğru anda hatırlatalım mı?" subtitle="Uygulama sizi en iyi, gün içindeki kısa sorularla tanır." />

      <View style={{ gap: Spacing.sm }}>
        {FAYDALAR.map(f => (
          <View key={f.baslik} style={[styles.satir, { backgroundColor: c.surface, borderColor: c.border }]}>
            <View style={[styles.simge, { backgroundColor: c.accentSoft }]}><Ionicons name={f.icon} size={20} color={c.accent} /></View>
            <View style={{ flex: 1 }}>
              <T variant="bodyStrong">{f.baslik}</T>
              <T variant="small" color="muted">{f.aciklama}</T>
            </View>
          </View>
        ))}
      </View>

      <View style={[styles.not, { backgroundColor: c.surfaceAlt }]}>
        <Ionicons name="moon" size={16} color={c.inkMuted} />
        <T variant="small" color="muted" style={{ flex: 1 }}>
          Gece 22.00 ile sabah 08.00 arasında hiç bildirim göndermeyiz. {"Hangi bildirimleri alacağınızı Ayarlar'dan tek tek seçebilirsiniz."}
        </T>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  satir: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, padding: Spacing.base, borderRadius: BorderRadius.lg, borderWidth: StyleSheet.hairlineWidth },
  simge: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  not: { flexDirection: 'row', gap: Spacing.sm, padding: Spacing.md, borderRadius: BorderRadius.md, marginTop: Spacing.xl },
});
