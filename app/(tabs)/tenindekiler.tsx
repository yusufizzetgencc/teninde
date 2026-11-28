/**
 * TENİNDE — Tenindekiler sekmesi: uygulamanın tüm araçları tek yerde (constants/tools.ts).
 * En üstte Koku Danışmanı koyu bir vitrin kartıyla öne çıkar; altında üç grup (Teninizi tanıyın · Karar verin ·
 * Alışveriş ve paylaşım) iki sütunlu kartlar hâlinde. Premium araçlar dokununca ödeme ekranını açar (requirePremium);
 * ekranların kendi içindeki ikinci kilit katmanı ayrıca durur (CLAUDE.md 9.3).
 */
import { TabHint } from '@/components/TabHint';
import { FeatureTile } from '@/components/tenindekiler/FeatureTile';
import { PageTitle, Screen, T, useTheme } from '@/components/kit';
import { PaywallScreen } from '@/components/paywall';
import { BorderRadius, Spacing } from '@/constants/theme';
import { ARAC_GRUPLARI, ONE_CIKAN_ARAC, TOOLS, Tool } from '@/constants/tools';
import { usePremiumGate } from '@/hooks/use-premium-gate';
import { hapticLight } from '@/utils/haptics';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

const ORNEK_SORULAR = ['Ofis için ne sıkayım?', 'Akşam yemeğine ne gider?', 'Annem için hediye'];

export default function TenindekilerScreen() {
  const router = useRouter();
  const c = useTheme();
  const { isPremium, requirePremium, paywallVisible, setPaywallVisible } = usePremiumGate();

  const ac = (t: Tool) => (t.premium ? requirePremium(() => router.push(t.route as any)) : router.push(t.route as any));
  const danisman = TOOLS.find(t => t.id === ONE_CIKAN_ARAC)!;

  return (
    <Screen>
      <PageTitle overline="Tenindekiler" title="Kokunuz için her şey" subtitle="Teninizi ölçün, karar verin, sevdiklerinizle paylaşın." />
      <TabHint id="tenindekiler" />

      {/* Öne çıkan: Koku Danışmanı */}
      <Pressable
        onPress={() => { hapticLight(); ac(danisman); }}
        accessibilityRole="button"
        accessibilityLabel="Koku Danışmanı'nı aç"
        style={({ pressed }) => [styles.vitrin, { backgroundColor: c.ink, opacity: pressed ? 0.92 : 1 }]}
      >
        <View style={styles.vitrinUst}>
          <View style={[styles.vitrinSimge, { backgroundColor: c.accent }]}>
            <Ionicons name="chatbubble-ellipses-outline" size={22} color={c.bg} />
          </View>
          <Ionicons name="arrow-forward" size={20} color={c.bg} />
        </View>
        <T variant="h2" style={{ color: c.bg, marginTop: Spacing.lg }}>Koku Danışmanı</T>
        <T variant="body" style={{ color: c.bg, opacity: 0.75, marginTop: 4 }}>
          Aklınızdakini yazın; teninize, dolabınıza ve havaya göre cevap versin.
        </T>
        <View style={styles.ornekler}>
          {ORNEK_SORULAR.map(s => (
            <View key={s} style={[styles.ornek, { borderColor: `${c.bg}40` }]}>
              <T variant="small" style={{ color: c.bg }}>{s}</T>
            </View>
          ))}
        </View>
      </Pressable>

      {ARAC_GRUPLARI.map(g => {
        const liste = TOOLS.filter(t => t.grup === g.id && t.id !== ONE_CIKAN_ARAC);
        return (
          <View key={g.id} style={{ marginTop: Spacing['2xl'] }}>
            <T variant="h2">{g.baslik}</T>
            <T variant="small" color="muted" style={{ marginTop: 2 }}>{g.aciklama}</T>
            <View style={styles.izgara}>
              {liste.map(t => (
                <FeatureTile key={t.id} tool={t} kilitli={t.premium && !isPremium} onPress={() => ac(t)} style={styles.hucre} />
              ))}
            </View>
          </View>
        );
      })}

      <PaywallScreen visible={paywallVisible} onClose={() => setPaywallVisible(false)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  vitrin: { borderRadius: BorderRadius['2xl'], padding: Spacing.xl },
  vitrinUst: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  vitrinSimge: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  ornekler: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, marginTop: Spacing.lg },
  ornek: { borderWidth: StyleSheet.hairlineWidth, borderRadius: BorderRadius.full, paddingHorizontal: Spacing.md, paddingVertical: 6 },
  izgara: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, marginTop: Spacing.md },
  hucre: { width: '48.8%' },
});
