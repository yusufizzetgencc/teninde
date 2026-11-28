/**
 * Tenindekiler özellik kartı — Tenindekiler sekmesindeki ızgarada ve Bugün ekranındaki "Tenindekiler" vitrininde ortak.
 * Simge amber tonlu yuvarlak içinde; Premium araçlarda (abone değilse) sağ üstte "Premium" rozeti.
 */
import { T, useTheme } from '@/components/kit';
import { BorderRadius, Spacing } from '@/constants/theme';
import type { Tool } from '@/constants/tools';
import { hapticLight } from '@/utils/haptics';
import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';

export function PremiumRozet() {
  const c = useTheme();
  return (
    <View style={[styles.rozet, { backgroundColor: c.accentSoft }]}>
      <Ionicons name="lock-closed" size={9} color={c.accent} />
      <T variant="overline" color="accent" style={styles.rozetYazi}>Premium</T>
    </View>
  );
}

export function FeatureTile({ tool, kilitli, onPress, style }: { tool: Tool; kilitli: boolean; onPress: () => void; style?: StyleProp<ViewStyle> }) {
  const c = useTheme();
  return (
    <Pressable
      onPress={() => { hapticLight(); onPress(); }}
      accessibilityRole="button"
      accessibilityLabel={`${tool.title}. ${tool.desc}${kilitli ? '. Premium' : ''}`}
      style={({ pressed }) => [styles.kart, { backgroundColor: c.surface, borderColor: c.border, opacity: pressed ? 0.85 : 1 }, style]}
    >
      <View style={styles.ust}>
        <View style={[styles.simge, { backgroundColor: c.accentSoft }]}>
          <Ionicons name={tool.icon} size={20} color={c.accent} />
        </View>
        {kilitli ? <PremiumRozet /> : null}
      </View>
      <T variant="bodyStrong" style={{ marginTop: Spacing.md }} numberOfLines={1}>{tool.title}</T>
      <T variant="small" color="muted" numberOfLines={2} style={{ marginTop: 2 }}>{tool.desc}</T>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  kart: { padding: Spacing.base, borderRadius: BorderRadius.lg, borderWidth: StyleSheet.hairlineWidth, minHeight: 132 },
  ust: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  simge: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  rozet: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 7, paddingVertical: 3, borderRadius: BorderRadius.full },
  rozetYazi: { fontSize: 9, lineHeight: 11, letterSpacing: 0.8 },
});
