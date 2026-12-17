/**
 * Aranabilir parfüm seçici (günün kokusu, karşılaştırma, katmanlama, günlük, dolap...).
 * Favoriler en üstte listelenir. Arama yapılınca listenin sonunda "Bulamadınız mı? Kendiniz ekleyin" çıkar:
 * kullanıcı katalogda olmayan parfümünü ekler (components/custom/CustomPerfumeSheet) ve eklenen parfüm seçilmiş olur.
 * izinliOzel=false verilirse bu satır gösterilmez (ör. yalnızca katalogdan seçilmesi gereken yerler).
 */
import { CustomPerfumeSheet } from '@/components/custom/CustomPerfumeSheet';
import { trLower } from '@/utils/text';
import { BorderRadius, FontFamilies, Spacing } from '@/constants/theme';
import { useApp } from '@/context/AppContext';
import { Parfum } from '@/types';
import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useRef, useState } from 'react';
import { FlatList, Modal, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconButton, T, useTheme } from './index';
import { PerfumeRow } from './perfume';

export const normalizeTr = (s: string) => trLower(s).normalize('NFD').replace(/[̀-ͯ]/g, '');

export function matchesQuery(p: Parfum, q: string) {
  if (!q) return true;
  const n = normalizeTr(q);
  const hay = normalizeTr([p.isim, p.marka, p.tip, p.ikincilTip, ...p.notalar.ust, ...p.notalar.orta, ...p.notalar.alt].filter(Boolean).join(' '));
  return n.split(/\s+/).every(t => hay.includes(t));
}

export function SearchField({ value, onChangeText, placeholder = 'Parfüm, marka veya nota ara' }: { value: string; onChangeText: (t: string) => void; placeholder?: string }) {
  const c = useTheme();
  return (
    <View style={[styles.search, { backgroundColor: c.surface, borderColor: c.border }]}>
      <Ionicons name="search" size={18} color={c.inkSubtle} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={c.inkSubtle}
        style={[styles.searchInput, { color: c.ink }]}
        returnKeyType="search"
        autoCorrect={false}
      />
      {value ? <Ionicons name="close-circle" size={18} color={c.inkSubtle} onPress={() => onChangeText('')} /> : null}
    </View>
  );
}

export function PerfumePicker({ visible, onClose, onSelect, title = 'Parfüm seçin', excludeIds = [], izinliOzel = true }: { visible: boolean; onClose: () => void; onSelect: (p: Parfum) => void; title?: string; excludeIds?: string[]; izinliOzel?: boolean }) {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const { parfumler, favorites } = useApp();
  const [q, setQ] = useState('');
  const [ekleAcik, setEkleAcik] = useState(false);
  // Eklenen parfüm, ekleme penceresi TAMAMEN kapandıktan sonra seçilir: iOS'ta üç pencere (ekleme, seçici, ardından
  // açılacak dolap ayrıntısı) aynı anda kapanıp açılırsa boş beyaz bir pencere kalıyordu.
  const bekleyen = useRef<Parfum | null>(null);
  const bekleyeniSec = () => {
    const p = bekleyen.current;
    bekleyen.current = null;
    if (!p) return;
    onSelect(p); setQ(''); onClose();
  };

  const data = useMemo(() => {
    const list = parfumler.filter(p => !excludeIds.includes(p.id) && matchesQuery(p, q));
    return [...list.filter(p => favorites.includes(p.id)), ...list.filter(p => !favorites.includes(p.id))];
  }, [parfumler, favorites, q, excludeIds]);

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: c.bg }}>
        <View style={styles.head}>
          <T variant="h2" style={{ flex: 1 }}>{title}</T>
          <IconButton name="close" onPress={onClose} accessibilityLabel="Kapat" />
        </View>
        <View style={{ paddingHorizontal: Spacing.lg }}>
          <SearchField value={q} onChangeText={setQ} />
        </View>
        <FlatList
          data={data}
          keyExtractor={p => p.id}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingHorizontal: Spacing.lg, paddingBottom: insets.bottom + Spacing.xl }}
          ListEmptyComponent={<T variant="body" color="muted" align="center" style={{ marginTop: Spacing['2xl'] }}>{q ? 'Katalogda bulunamadı.' : 'Sonuç bulunamadı.'}</T>}
          ListFooterComponent={izinliOzel && q.trim().length >= 2 ? (
            <Pressable onPress={() => setEkleAcik(true)} style={({ pressed }) => [styles.ekle, { borderColor: c.accent, opacity: pressed ? 0.8 : 1 }]} accessibilityRole="button">
              <Ionicons name="add-circle-outline" size={22} color={c.accent} />
              <View style={{ flex: 1 }}>
                <T variant="bodyStrong" color="accent">Bulamadınız mı? Kendiniz ekleyin</T>
                <T variant="small" color="muted">“{q.trim()}” dolabınıza, günlüğünüze, her yere eklenir.</T>
              </View>
            </Pressable>
          ) : null}
          renderItem={({ item }) => (
            <PerfumeRow
              parfum={item}
              onPress={() => { onSelect(item); setQ(''); onClose(); }}
              right={favorites.includes(item.id) ? <Ionicons name="heart" size={16} color={c.accent} /> : undefined}
            />
          )}
        />
      </View>
      <CustomPerfumeSheet
        visible={ekleAcik}
        onClose={() => setEkleAcik(false)}
        baslangicIsim={q}
        onSaved={p => { bekleyen.current = p; setEkleAcik(false); if (Platform.OS !== 'ios') setTimeout(bekleyeniSec, 350); }}
        onDismiss={bekleyeniSec}
      />
    </Modal>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', paddingLeft: Spacing.lg, paddingRight: Spacing.sm, paddingTop: Spacing.lg, paddingBottom: Spacing.md },
  ekle: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, marginTop: Spacing.lg, padding: Spacing.base, borderRadius: BorderRadius.md, borderWidth: 1, borderStyle: 'dashed' },
  search: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, height: 46, paddingHorizontal: Spacing.md, borderRadius: BorderRadius.md, borderWidth: StyleSheet.hairlineWidth },
  searchInput: { flex: 1, fontFamily: FontFamilies.regular, fontSize: 15, height: '100%' },
});
