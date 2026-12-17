/**
 * "Günün ritmi" — uygulamanın günlük döngüsünü her gün sessizce öğretir (Bugün ekranı):
 * Sabah seç ve kaydet → gün içinde Lab kontrolü → akşam "ne kadar kaldı?". Biten adım işaretlenir,
 * sıradaki amber çerçeveyle vurgulanır.
 */
import { IconName, T, useTheme } from '@/components/kit';
import { BorderRadius, Spacing } from '@/constants/theme';
import { hapticLight } from '@/utils/haptics';
import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

export interface RitimAdimi {
  id: string;
  zaman: string;
  baslik: string;
  icon: IconName;
  tamam: boolean;
  onPress?: () => void;
}

export function DayRhythm({ adimlar }: { adimlar: RitimAdimi[] }) {
  const c = useTheme();
  const siradaki = adimlar.find(a => !a.tamam)?.id;
  return (
    <View style={styles.satir}>
      {adimlar.map(a => {
        const sirada = a.id === siradaki;
        return (
          <Pressable
            key={a.id}
            onPress={a.onPress ? () => { hapticLight(); a.onPress!(); } : undefined}
            accessibilityRole="button"
            accessibilityLabel={`${a.zaman}: ${a.baslik}${a.tamam ? ', tamamlandı' : ''}`}
            style={({ pressed }) => [
              styles.kutu,
              {
                backgroundColor: a.tamam ? c.accentSoft : c.surface,
                borderColor: sirada ? c.accent : a.tamam ? 'transparent' : c.border,
                borderWidth: sirada ? 1.5 : StyleSheet.hairlineWidth,
                opacity: pressed ? 0.85 : 1,
              },
            ]}
          >
            <View style={styles.ust}>
              <Ionicons name={a.icon} size={18} color={a.tamam || sirada ? c.accent : c.inkMuted} />
              {a.tamam ? <Ionicons name="checkmark-circle" size={16} color={c.accent} /> : null}
            </View>
            <T variant="overline" color={sirada ? 'accent' : 'subtle'} style={{ marginTop: Spacing.md }}>{a.zaman}</T>
            <T variant="smallStrong" numberOfLines={2} style={{ marginTop: 2 }}>{a.baslik}</T>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  satir: { flexDirection: 'row', gap: Spacing.sm, marginTop: Spacing.md },
  kutu: { flex: 1, padding: Spacing.md, borderRadius: BorderRadius.md, minHeight: 108 },
  ust: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
