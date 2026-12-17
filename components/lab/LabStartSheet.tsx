/**
 * Teninde Lab — test başlatma paneli (tek ekran).
 * Sıkış anındaki üç bilgi sorulur: kaç fıs, nereye, hangi ortam. Bunlar sonucun yorumlanmasını sağlar
 * (aynı parfüm 2 fısla ve 6 fısla farklı davranır; kıyafete sıkılan koku tende ölçülmez).
 */
import { Button, Chip, IconButton, OptionCard, T, useTheme } from '@/components/kit';
import { Bottle, brandCaps } from '@/components/kit/perfume';
import { Spacing } from '@/constants/theme';
import { LabOrtam, LabUygulamaYeri, Parfum } from '@/types';
import { hapticLight } from '@/utils/haptics';
import React, { useEffect, useState } from 'react';
import { Modal, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const YERLER: { value: LabUygulamaYeri; label: string }[] = [
  { value: 'boyun', label: 'Boyun' },
  { value: 'bilek', label: 'Bilek' },
  { value: 'gogus', label: 'Göğüs' },
  { value: 'kiyafet', label: 'Kıyafet' },
];

const ORTAMLAR: { value: LabOrtam; label: string; hint: string }[] = [
  { value: 'kapali', label: 'Kapalı ortam', hint: 'Ofis, ev, sınıf' },
  { value: 'acik', label: 'Açık hava', hint: 'Dışarıda, rüzgârlı' },
  { value: 'karisik', label: 'Karışık', hint: 'Gün içinde ikisi de' },
];

export function LabStartSheet({
  visible, parfum, onClose, onStart,
}: {
  visible: boolean;
  parfum?: Parfum;
  onClose: () => void;
  onStart: (detay: { fisSayisi: number; uygulamaYerleri: LabUygulamaYeri[]; ortam: LabOrtam }) => void;
}) {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const [fis, setFis] = useState(3);
  const [yerler, setYerler] = useState<LabUygulamaYeri[]>(['boyun']);
  const [ortam, setOrtam] = useState<LabOrtam>('kapali');

  useEffect(() => {
    if (visible) { setFis(3); setYerler(['boyun']); setOrtam('kapali'); }
  }, [visible]);

  const yerSec = (v: LabUygulamaYeri) => {
    hapticLight();
    setYerler(prev => (prev.includes(v) ? prev.filter(x => x !== v) : [...prev, v]));
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: c.bg }}>
        <View style={styles.head}>
          <T variant="h2" style={{ flex: 1 }}>Kalıcılık testi</T>
          <IconButton name="close" onPress={onClose} accessibilityLabel="Kapat" />
        </View>

        <ScrollView contentContainerStyle={{ padding: Spacing.lg }}>
          {parfum ? (
            <View style={[styles.parfum, { backgroundColor: c.surface, borderColor: c.border }]}>
              <Bottle parfum={parfum} size={44} />
              <View style={{ flex: 1 }}>
                <T variant="overline" caps={brandCaps(parfum)} color="subtle">{parfum.marka}</T>
                <T variant="h3" numberOfLines={1}>{parfum.isim}</T>
              </View>
            </View>
          ) : null}

          <T variant="body" color="muted" style={{ marginTop: Spacing.lg }}>
            Şimdi sıkın; 1., 3., 6. ve 9. saatte kokuyu ne kadar hissettiğinizi soracağız. Cevaplarınız teninizin gerçek kalıcılık eğrisini çıkarır.
          </T>

          <T variant="smallStrong" style={{ marginTop: Spacing.xl, marginBottom: Spacing.sm }}>Kaç fıs sıktınız?</T>
          <View style={[styles.sayac, { borderColor: c.border, backgroundColor: c.surface }]}>
            <IconButton name="remove" onPress={() => { hapticLight(); setFis(f => Math.max(1, f - 1)); }} accessibilityLabel="Azalt" color={fis <= 1 ? c.inkSubtle : c.ink} />
            <View style={{ flex: 1, alignItems: 'center' }}>
              <T variant="h2">{fis}</T>
              <T variant="small" color="subtle">fıs</T>
            </View>
            <IconButton name="add" onPress={() => { hapticLight(); setFis(f => Math.min(10, f + 1)); }} accessibilityLabel="Artır" color={fis >= 10 ? c.inkSubtle : c.ink} />
          </View>

          <T variant="smallStrong" style={{ marginTop: Spacing.xl, marginBottom: Spacing.sm }}>Nereye sıktınız?</T>
          <View style={styles.cipler}>
            {YERLER.map(y => (
              <Chip key={y.value} label={y.label} selected={yerler.includes(y.value)} onPress={() => yerSec(y.value)} />
            ))}
          </View>
          {yerler.length === 1 && yerler[0] === 'kiyafet' ? (
            <T variant="small" color="muted" style={{ marginTop: Spacing.sm }}>
              Yalnızca kıyafete sıkıldığında sonuç teninizi değil kumaşı anlatır; ten kalibrasyonuna katılmaz.
            </T>
          ) : null}

          <T variant="smallStrong" style={{ marginTop: Spacing.xl, marginBottom: Spacing.sm }}>Gün çoğunlukla nerede geçecek?</T>
          <View style={{ gap: Spacing.sm }}>
            {ORTAMLAR.map(o => (
              <OptionCard key={o.value} title={o.label} subtitle={o.hint} selected={ortam === o.value} onPress={() => { hapticLight(); setOrtam(o.value); }} />
            ))}
          </View>

          <T variant="small" color="subtle" style={{ marginTop: Spacing.lg }}>
            Telefon kokuyu ölçmez; bu sizin gözlemlerinizdir. Sonuçlar yaklaşık değerlerdir.
          </T>
        </ScrollView>

        <View style={[styles.foot, { paddingBottom: insets.bottom + Spacing.md, borderTopColor: c.border }]}>
          <Button
            label="Sıktım, testi başlat"
            icon="flask-outline"
            disabled={!parfum || yerler.length === 0}
            onPress={() => onStart({ fisSayisi: fis, uygulamaYerleri: yerler, ortam })}
          />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingHorizontal: Spacing.lg, paddingTop: Spacing.lg },
  parfum: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, padding: Spacing.md, borderRadius: 16, borderWidth: StyleSheet.hairlineWidth },
  sayac: { flexDirection: 'row', alignItems: 'center', padding: Spacing.md, borderRadius: 16, borderWidth: StyleSheet.hairlineWidth },
  cipler: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  foot: { paddingHorizontal: Spacing.lg, paddingTop: Spacing.md, borderTopWidth: StyleSheet.hairlineWidth },
});
