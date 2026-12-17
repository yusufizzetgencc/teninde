/**
 * Sekme ipucu — bir sekmeye ilk girişte üstte tek satır, kapatılınca bir daha çıkmaz (AppContext → ipucuGoruldu).
 * Ekranı karartan baloncuklu turların yerine: rahatsız etmeden "burada ne yapılır"ı söyler.
 */
import { T, useTheme } from '@/components/kit';
import { BorderRadius, Spacing } from '@/constants/theme';
import { useApp } from '@/context/AppContext';
import { hapticLight } from '@/utils/haptics';
import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

export const SEKME_IPUCLARI = {
  kesfet: 'Tüm parfümler burada. "Size göre" sıralamada en uyumlular en üstte; filtreyle marka, aile ve fiyat seçin.',
  tenindekiler: 'Her kart bir araç: kalıcılık testi başlatın, iki parfümü karşılaştırın ya da biri için hediye seçin. Kilitli olanlar Premium.',
  dolabim: 'Sahip olduğunuz parfümleri ekleyin; günlük öneriler buradan gelir. Favoriler ve listeleriniz de burada.',
  profil: 'Ten profiliniz, zevkiniz ve uygulamanın sizden öğrendikleri. Cevaplarınızı tek tek buradan değiştirebilirsiniz.',
} as const;

export type SekmeIpucu = keyof typeof SEKME_IPUCLARI;

export function TabHint({ id }: { id: SekmeIpucu }) {
  const c = useTheme();
  const { rehber, ipucuGoruldu, isOnboardingComplete } = useApp();
  if (!isOnboardingComplete || rehber.ipuclari.includes(id)) return null;
  return (
    <View style={[styles.kutu, { backgroundColor: c.accentSoft }]}>
      <Ionicons name="bulb-outline" size={18} color={c.accent} />
      <T variant="small" style={{ flex: 1 }}>{SEKME_IPUCLARI[id]}</T>
      <Pressable onPress={() => { hapticLight(); ipucuGoruldu(id); }} hitSlop={10} accessibilityLabel="İpucunu kapat">
        <Ionicons name="close" size={18} color={c.inkMuted} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  kutu: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.sm, padding: Spacing.md, borderRadius: BorderRadius.md, marginBottom: Spacing.lg },
});
