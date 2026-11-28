/**
 * TENİNDE — "Parfümünüz var mı?" (testten hemen sonra, analiz ekranından önce)
 *
 * Başlangıç rehberinin tek zorunlu adımı (services/guidePlan → yol). Cevaba göre Bugün ekranındaki
 * "İlk adımlar" iki ayrı yoldan ilerler. "Evet" denirse dolap burada kurulabilir (atlanabilir).
 */
import { Button, OptionCard, PageTitle, Screen, T, useTheme } from '@/components/kit';
import { Bottle, brandCaps } from '@/components/kit/perfume';
import { PerfumePicker } from '@/components/kit/PerfumePicker';
import { BorderRadius, Spacing } from '@/constants/theme';
import { useApp } from '@/context/AppContext';
import { track } from '@/services/analytics';
import { loadNotificationPreferences } from '@/services/storage';
import type { RehberYolu } from '@/services/guidePlan';
import { hapticLight } from '@/utils/haptics';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

export default function BaslangicScreen() {
  const router = useRouter();
  const c = useTheme();
  const { rehber, rehberGuncelle, wardrobe, wardrobeParfums, addToWardrobe, removeFromWardrobe } = useApp();
  const [yol, setYol] = useState<RehberYolu | null>(rehber.yol);
  const [pickerOpen, setPickerOpen] = useState(false);

  const sec = (y: RehberYolu) => { hapticLight(); setYol(y); };
  const devam = async () => {
    if (!yol) return;
    rehberGuncelle({ yol });
    track('guide_path', { yol, dolap: wardrobeParfums.length });
    // Bildirimler kapalıysa önce neden istediğimizi anlatan izin ekranı (/bildirim-izni); açıksa doğrudan analize
    const acik = (await loadNotificationPreferences()).enabled;
    router.replace(acik ? '/ad-loading' : '/bildirim-izni');
  };

  return (
    <Screen
      footer={
        <Button
          label={!yol ? 'Bir seçenek seçin' : yol === 'var' && wardrobeParfums.length === 0 ? 'Şimdilik atla' : 'Devam'}
          iconRight="arrow-forward"
          disabled={!yol}
          variant={yol === 'var' && wardrobeParfums.length === 0 ? 'secondary' : 'primary'}
          onPress={devam}
        />
      }
    >
      <PageTitle overline="Son bir soru" title="Parfümünüz var mı?" subtitle="Cevabınıza göre uygulamayı size göre kuralım. Sonradan değiştirebilirsiniz." />

      <View style={{ gap: Spacing.sm }}>
        <OptionCard
          icon="file-tray-stacked-outline"
          title="Evet, parfümlerim var"
          subtitle="Dolabınızı kuralım; günlük öneriler sahip olduklarınızdan gelsin."
          selected={yol === 'var'}
          onPress={() => sec('var')}
        />
        <OptionCard
          icon="search-outline"
          title="Henüz yok, arıyorum"
          subtitle="Size uygun olanları bulup mağazada denemenize yardım edelim."
          selected={yol === 'yok'}
          onPress={() => sec('yok')}
        />
      </View>

      {yol === 'var' ? (
        <View style={{ marginTop: Spacing['2xl'] }}>
          <T variant="h3">Hangi parfümleriniz var?</T>
          <T variant="small" color="muted" style={{ marginTop: 2 }}>En sık kullandığınız 3 tanesiyle başlamanız yeterli.</T>

          <View style={{ marginTop: Spacing.md, gap: Spacing.sm }}>
            {wardrobeParfums.map(p => {
              const item = wardrobe.find(w => w.parfumId === p.id);
              return (
                <View key={p.id} style={[styles.satir, { backgroundColor: c.surface, borderColor: c.border }]}>
                  <View style={[styles.sise, { backgroundColor: c.surfaceAlt }]}><Bottle parfum={p} size={30} /></View>
                  <View style={{ flex: 1 }}>
                    <T variant="overline" caps={brandCaps(p)} color="subtle">{p.marka}</T>
                    <T variant="bodyStrong" numberOfLines={1}>{p.isim}</T>
                  </View>
                  {item ? (
                    <Pressable onPress={() => removeFromWardrobe(item.id)} hitSlop={10} accessibilityLabel={`${p.isim} dolaptan çıkar`}>
                      <Ionicons name="close-circle" size={22} color={c.inkSubtle} />
                    </Pressable>
                  ) : null}
                </View>
              );
            })}
            <Pressable
              onPress={() => { hapticLight(); setPickerOpen(true); }}
              style={({ pressed }) => [styles.ekle, { borderColor: c.accent, opacity: pressed ? 0.8 : 1 }]}
            >
              <Ionicons name="add" size={20} color={c.accent} />
              <T variant="bodyStrong" color="accent">{wardrobeParfums.length ? 'Bir parfüm daha ekle' : 'Parfüm ekle'}</T>
            </Pressable>
          </View>
        </View>
      ) : null}

      <PerfumePicker
        visible={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title="Dolabınıza ekleyin"
        excludeIds={wardrobeParfums.map(p => p.id)}
        onSelect={p => addToWardrobe(p.id)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  satir: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, padding: Spacing.md, borderRadius: BorderRadius.md, borderWidth: StyleSheet.hairlineWidth },
  sise: { width: 44, height: 52, borderRadius: BorderRadius.sm, alignItems: 'center', justifyContent: 'center' },
  ekle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.sm, padding: Spacing.base, borderRadius: BorderRadius.md, borderWidth: 1, borderStyle: 'dashed' },
});
