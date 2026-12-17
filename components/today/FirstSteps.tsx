/**
 * "İlk adımlar" — uygulamayı yaparak tanıtan rehber kartı (Bugün ekranı). Mantık services/guidePlan'da (SAF).
 *  - Yol seçilmediyse tek soru: "Parfümünüz var mı?"
 *  - Sıradaki adım vurgulu: "Başla" + "Sonra" (1 gün erteler); kilitli adımlar nedenini söyler (akşam, Lab)
 *  - Üstte "Önerileriniz %X kişisel": profil doluluğu + öğrenen motorun güveni (dürüst gösterge)
 *  - "Gizle" yalnızca bu oturum için; uygulama yeniden açılınca kart geri gelir
 */
import { Button, ProgressLine, T, useTheme } from '@/components/kit';
import { BorderRadius, Spacing } from '@/constants/theme';
import type { RehberAdimi, RehberYolu } from '@/services/guidePlan';
import { hapticLight } from '@/utils/haptics';
import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

interface Props {
  adimlar: RehberAdimi[];
  yol: RehberYolu | null;
  kisisellik: number;
  onAdim: (id: string) => void;
  onSonra: (id: string) => void;
  onYol: (yol: RehberYolu) => void;
  onGizle: () => void;
}

export function FirstSteps({ adimlar, yol, kisisellik, onAdim, onSonra, onYol, onGizle }: Props) {
  const c = useTheme();
  const biten = adimlar.filter(a => a.durum === 'tamam').length;

  return (
    <View style={[styles.kart, { backgroundColor: c.surface, borderColor: c.border }]}>
      <View style={styles.bas}>
        <View style={{ flex: 1 }}>
          <T variant="overline" color="accent">{yol ? `İlk adımlar · ${biten}/${adimlar.length}` : 'İlk adımlar'}</T>
          <T variant="h3" style={{ marginTop: 4 }}>{"Teninde'yi birlikte tanıyalım"}</T>
        </View>
        <Pressable onPress={onGizle} hitSlop={10} accessibilityLabel="İlk adımları şimdilik gizle">
          <T variant="smallStrong" color="subtle">Gizle</T>
        </Pressable>
      </View>

      {/* Dürüst gösterge: her adım önerileri gerçekten keskinleştirir */}
      <View style={[styles.kisisel, { backgroundColor: c.surfaceAlt }]}>
        <View style={styles.kisiselUst}>
          <T variant="smallStrong">Önerileriniz <T variant="smallStrong" color="accent">%{kisisellik}</T> kişisel</T>
          <Ionicons name="sparkles-outline" size={14} color={c.accent} />
        </View>
        <ProgressLine value={kisisellik} height={4} />
        <T variant="small" color="muted">Her adım, size önerdiklerimizi biraz daha size göre yapar.</T>
      </View>

      {!yol ? (
        <View>
          <T variant="bodyStrong">Parfümünüz var mı?</T>
          <T variant="small" color="muted" style={{ marginTop: 2 }}>Cevabınıza göre size uygun adımları gösterelim.</T>
          <View style={styles.yolSatir}>
            <Button label="Evet, var" icon="file-tray-stacked-outline" size="sm" onPress={() => onYol('var')} style={{ flex: 1 }} />
            <Button label="Henüz yok" icon="search-outline" size="sm" variant="secondary" onPress={() => onYol('yok')} style={{ flex: 1 }} />
          </View>
        </View>
      ) : (
        <View style={{ gap: 2 }}>
          {adimlar.map(a => <AdimSatiri key={a.id} adim={a} onAdim={onAdim} onSonra={onSonra} />)}
        </View>
      )}

      {yol ? (
        <Pressable onPress={() => { hapticLight(); onYol(yol === 'var' ? 'yok' : 'var'); }} hitSlop={8} style={{ alignSelf: 'flex-start' }}>
          <T variant="small" color="subtle">{yol === 'var' ? 'Henüz parfümüm yok' : 'Parfümüm var, dolabımı kurayım'}</T>
        </Pressable>
      ) : null}
    </View>
  );
}

function AdimSatiri({ adim: a, onAdim, onSonra }: { adim: RehberAdimi; onAdim: (id: string) => void; onSonra: (id: string) => void }) {
  const c = useTheme();
  const sirada = a.durum === 'sirada';
  const ikon = a.durum === 'tamam' ? 'checkmark-circle' : a.durum === 'kilitli' ? 'lock-closed-outline' : a.durum === 'ertelendi' ? 'time-outline' : sirada ? 'ellipse' : 'ellipse-outline';
  const renk = a.durum === 'tamam' || sirada ? c.accent : c.inkSubtle;

  if (sirada) {
    return (
      <View style={[styles.sirada, { backgroundColor: c.accentSoft }]}>
        <View style={styles.satirUst}>
          <Ionicons name={ikon} size={20} color={renk} />
          <View style={{ flex: 1 }}>
            <T variant="bodyStrong">{a.baslik}</T>
            <T variant="small" color="muted">{a.aciklama}</T>
          </View>
        </View>
        <View style={styles.eylemler}>
          <Button label="Başla" iconRight="arrow-forward" size="sm" onPress={() => onAdim(a.id)} style={{ flex: 1 }} />
          <Pressable onPress={() => { hapticLight(); onSonra(a.id); }} hitSlop={8} style={styles.sonra} accessibilityLabel={`${a.baslik}: yarın hatırlat`}>
            <T variant="smallStrong" color="muted">Sonra</T>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <Pressable
      disabled={a.durum === 'tamam' || a.durum === 'kilitli'}
      onPress={() => { hapticLight(); onAdim(a.id); }}
      style={({ pressed }) => [styles.satir, { opacity: pressed ? 0.8 : 1 }]}
      accessibilityState={{ checked: a.durum === 'tamam', disabled: a.durum === 'kilitli' }}
    >
      <Ionicons name={ikon} size={20} color={renk} />
      <View style={{ flex: 1 }}>
        <T variant="bodyStrong" color={a.durum === 'tamam' ? 'subtle' : a.durum === 'kilitli' ? 'muted' : 'ink'} style={a.durum === 'tamam' ? { textDecorationLine: 'line-through' } : null}>
          {a.baslik}
        </T>
        {a.durum === 'kilitli' && a.kilit ? <T variant="small" color="subtle">{a.kilit}</T> : null}
        {a.durum === 'ertelendi' ? <T variant="small" color="subtle">Yarın hatırlatacağız</T> : null}
      </View>
      {a.durum === 'bekliyor' || a.durum === 'ertelendi' ? <Ionicons name="chevron-forward" size={16} color={c.inkSubtle} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  kart: { borderRadius: BorderRadius.lg, borderWidth: StyleSheet.hairlineWidth, padding: Spacing.base, gap: Spacing.md },
  bas: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.md },
  kisisel: { borderRadius: BorderRadius.md, padding: Spacing.md, gap: 6 },
  kisiselUst: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  yolSatir: { flexDirection: 'row', gap: Spacing.sm, marginTop: Spacing.md },
  sirada: { borderRadius: BorderRadius.md, padding: Spacing.md, gap: Spacing.md },
  satirUst: { flexDirection: 'row', gap: Spacing.md, alignItems: 'flex-start' },
  eylemler: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingLeft: 32 },
  sonra: { paddingHorizontal: Spacing.md, paddingVertical: 8 },
  satir: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingVertical: 10, paddingHorizontal: Spacing.md },
});
