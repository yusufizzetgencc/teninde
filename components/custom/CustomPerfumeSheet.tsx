/**
 * "Parfümünüzü ekleyin" — katalogda olmayan parfümü kullanıcı kendisi ekler / düzenler (engine/custom-perfume.ts).
 *
 * Tek ekran, kısa: ad + marka + aile zorunlu; konsantrasyon, cinsiyet ve notalar isteğe bağlı.
 *  - Marka yazılırken katalogdaki markalar öneri olarak çıkar (aynı marka iki farklı yazımla kaydedilmesin).
 *  - Notalar katman katman (üst / orta / alt) girilir; yazarken katalogdaki notalardan öneri çipleri çıkar.
 *  - "Teninde kataloğuna önerin": parfüm doğrulanıp herkes için eklenirse kullanıcınınki de otomatik resmi
 *    kayda taşınır (services/catalogPlan → kimlikleriTasi). Kimlik bilgisi gönderilmez.
 * Ücretsiz kullanıcı FREE_CUSTOM_PERFUME_LIMIT kadar ekleyebilir (düzenleme sınırsız).
 */
import { Button, Chip, IconButton, T, useTheme } from '@/components/kit';
import { PaywallScreen } from '@/components/paywall';
import { FREE_CUSTOM_PERFUME_LIMIT } from '@/constants/premiumLimits';
import { BorderRadius, FontFamilies, Spacing } from '@/constants/theme';
import { useApp } from '@/context/AppContext';
import { girdiHatasi, KOKU_AILELERI, notaListesi, OzelParfumGirdisi } from '@/engine/custom-perfume';
import { usePremiumGate } from '@/hooks/use-premium-gate';
import { Cinsiyet, KokuTipi, KonsantrasyonTercihi, Parfum } from '@/types';
import { hapticLight, hapticSuccess } from '@/utils/haptics';
import { trLower } from '@/utils/text';
import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Switch, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type Katman = 'ust' | 'orta' | 'alt';
const KATMANLAR: { v: Katman; l: string; ipucu: string }[] = [
  { v: 'ust', l: 'Üst', ipucu: 'İlk dakikalarda: narenciye, baharat…' },
  { v: 'orta', l: 'Orta', ipucu: 'Kokunun kalbi: çiçekler, baharatlar…' },
  { v: 'alt', l: 'Alt', ipucu: 'Saatlerce kalan: odunlar, misk, vanilya…' },
];
const KONSANTRASYON: { v: KonsantrasyonTercihi; l: string }[] = [
  { v: 'eau_de_cologne', l: 'Kolonya (EDC)' },
  { v: 'eau_de_toilette', l: 'EDT' },
  { v: 'eau_de_parfum', l: 'EDP' },
  { v: 'parfum', l: 'Parfum / Extrait' },
  { v: 'fark_etmez', l: 'Bilmiyorum' },
];
const CINSIYET: { v: Cinsiyet; l: string }[] = [
  { v: 'kadın', l: 'Kadın' },
  { v: 'erkek', l: 'Erkek' },
  { v: 'unisex', l: 'Unisex' },
];

interface Props {
  visible: boolean;
  onClose: () => void;
  /** Kaydedilince yeni/güncellenen parfüm */
  onSaved?: (p: Parfum) => void;
  /** Düzenleme: mevcut kişisel parfümün kimliği */
  duzenleId?: string | null;
  /** Aramada yazılan metin: ad alanına önceden konur */
  baslangicIsim?: string;
  /** Pencere TAMAMEN kapandıktan sonra (iOS). Üst üste pencerelerde bir sonraki pencereyi açmak için kullanın. */
  onDismiss?: () => void;
}

export function CustomPerfumeSheet({ visible, onClose, onSaved, duzenleId, baslangicIsim, onDismiss }: Props) {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const { parfumler, ozelGirdi, ozelParfumEkle, ozelParfumGuncelle, ozelParfumSayisi } = useApp();
  const { isPremium, paywallVisible, setPaywallVisible } = usePremiumGate();

  const [isim, setIsim] = useState('');
  const [marka, setMarka] = useState('');
  const [tip, setTip] = useState<KokuTipi | null>(null);
  const [ikincil, setIkincil] = useState<KokuTipi | null>(null);
  const [ikincilAcik, setIkincilAcik] = useState(false);
  const [kons, setKons] = useState<KonsantrasyonTercihi | null>(null);
  const [cins, setCins] = useState<Cinsiyet | null>(null);
  const [notalar, setNotalar] = useState<Record<Katman, string[]>>({ ust: [], orta: [], alt: [] });
  const [katman, setKatman] = useState<Katman>('ust');
  const [notaMetni, setNotaMetni] = useState('');
  const [oner, setOner] = useState(true);
  const [kaynakUrl, setKaynakUrl] = useState('');
  const [hata, setHata] = useState<string | null>(null);
  const [kaydediliyor, setKaydediliyor] = useState(false);

  // Açılınca formu doldur (düzenleme) ya da sıfırla (yeni)
  useEffect(() => {
    if (!visible) return;
    const g = duzenleId ? ozelGirdi(duzenleId) : null;
    setIsim(g?.isim ?? baslangicIsim?.trim() ?? '');
    setMarka(g?.marka ?? '');
    setTip(g?.tip ?? null);
    setIkincil(g?.ikincilTip ?? null);
    setIkincilAcik(!!g?.ikincilTip);
    setKons(g?.konsantrasyon ?? null);
    setCins(g?.cinsiyet ?? null);
    setNotalar({ ust: g?.notalar?.ust ?? [], orta: g?.notalar?.orta ?? [], alt: g?.notalar?.alt ?? [] });
    setKatman('ust');
    setNotaMetni('');
    setOner(!duzenleId);
    setKaynakUrl(g?.kaynakUrl ?? '');
    setHata(null);
  }, [visible, duzenleId, baslangicIsim, ozelGirdi]);

  /** Katalogdaki markalar (öneri için) ve notalar (çip önerisi için) */
  const markalar = useMemo(() => [...new Set(parfumler.filter(p => !p.ozel && p.marka).map(p => p.marka as string))].sort((a, b) => a.localeCompare(b, 'tr')), [parfumler]);
  const tumNotalar = useMemo(() => {
    const say = new Map<string, number>();
    parfumler.forEach(p => [...p.notalar.ust, ...p.notalar.orta, ...p.notalar.alt].forEach(n => { const k = trLower(n); say.set(k, (say.get(k) ?? 0) + 1); }));
    return [...say.entries()].sort((a, b) => b[1] - a[1]).map(([n]) => n);
  }, [parfumler]);

  const markaOnerileri = useMemo(() => {
    const q = trLower(marka.trim());
    if (!q) return [];
    const tam = markalar.find(m => trLower(m) === q);
    if (tam) return [];
    return markalar.filter(m => trLower(m).includes(q)).slice(0, 6);
  }, [marka, markalar]);

  const notaOnerileri = useMemo(() => {
    const q = trLower(notaMetni.trim());
    const secili = new Set([...notalar.ust, ...notalar.orta, ...notalar.alt]);
    const havuz = tumNotalar.filter(n => !secili.has(n));
    return (q ? havuz.filter(n => n.includes(q)) : havuz).slice(0, 10);
  }, [notaMetni, notalar, tumNotalar]);

  const notaEkle = (metin: string) => {
    const yeni = notaListesi(metin);
    if (!yeni.length) return;
    hapticLight();
    setNotalar(n => ({ ...n, [katman]: notaListesi([...n[katman], ...yeni]) }));
    setNotaMetni('');
  };
  const notaCikar = (k: Katman, nota: string) => setNotalar(n => ({ ...n, [k]: n[k].filter(x => x !== nota) }));

  const kaydet = async () => {
    const girdi: OzelParfumGirdisi = {
      isim, marka, tip: tip as KokuTipi,
      ikincilTip: ikincilAcik ? ikincil : null,
      cinsiyet: cins, konsantrasyon: kons,
      notalar: { ...notalar, ...(notaMetni.trim() ? { [katman]: notaListesi([...notalar[katman], notaMetni]) } : {}) },
      kaynakUrl: oner && kaynakUrl.trim() ? kaynakUrl.trim() : null,
    };
    const h = girdiHatasi(girdi);
    if (h) { setHata(h); return; }
    if (!duzenleId && !isPremium && ozelParfumSayisi >= FREE_CUSTOM_PERFUME_LIMIT) { setPaywallVisible(true); return; }
    setKaydediliyor(true);
    try {
      const p = duzenleId ? await ozelParfumGuncelle(duzenleId, girdi) : await ozelParfumEkle(girdi, { katalogaOner: oner });
      hapticSuccess();
      onSaved?.(p);
      onClose();
    } catch {
      setHata('Kaydedilemedi. Tekrar deneyin.');
    } finally {
      setKaydediliyor(false);
    }
  };

  const girdiStil = [styles.input, { backgroundColor: c.surface, borderColor: c.border, color: c.ink }];

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose} onDismiss={onDismiss}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: c.bg }}>
        <View style={styles.bas}>
          <View style={{ flex: 1 }}>
            <T variant="h2">{duzenleId ? 'Parfümü düzenle' : 'Parfümünüzü ekleyin'}</T>
            <T variant="small" color="muted">Katalogda yoksa kendiniz ekleyin; uygulamanın her yerinde kullanılır.</T>
          </View>
          <IconButton name="close" onPress={onClose} accessibilityLabel="Kapat" />
        </View>

        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: Spacing.lg, paddingBottom: Spacing['2xl'] }}>
          <Etiket metin="Adı" zorunlu />
          <TextInput value={isim} onChangeText={t => { setIsim(t); setHata(null); }} placeholder="Ör. Naxos" placeholderTextColor={c.inkSubtle} style={girdiStil} maxLength={80} autoCorrect={false} />

          <Etiket metin="Markası" zorunlu />
          <TextInput value={marka} onChangeText={t => { setMarka(t); setHata(null); }} placeholder="Ör. Xerjoff" placeholderTextColor={c.inkSubtle} style={girdiStil} maxLength={60} autoCorrect={false} />
          {markaOnerileri.length ? (
            <View style={styles.cipler}>
              {markaOnerileri.map(m => <Chip key={m} label={m} onPress={() => setMarka(m)} />)}
            </View>
          ) : null}

          <Etiket metin="Koku ailesi" zorunlu />
          <View style={styles.cipler}>
            {KOKU_AILELERI.map(a => <Chip key={a} label={a} selected={tip === a} onPress={() => { setTip(a); setHata(null); if (ikincil === a) setIkincil(null); }} />)}
          </View>
          {ikincilAcik ? (
            <>
              <Etiket metin="İkinci aile" />
              <View style={styles.cipler}>
                {KOKU_AILELERI.filter(a => a !== tip).map(a => <Chip key={a} label={a} selected={ikincil === a} onPress={() => setIkincil(ikincil === a ? null : a)} />)}
              </View>
            </>
          ) : tip ? (
            <Pressable onPress={() => setIkincilAcik(true)} hitSlop={8} style={{ marginTop: Spacing.sm }}>
              <T variant="smallStrong" color="accent">+ İkinci bir aile ekle</T>
            </Pressable>
          ) : null}

          <Etiket metin="Konsantrasyon" />
          <View style={styles.cipler}>
            {KONSANTRASYON.map(k => <Chip key={k.v} label={k.l} selected={kons === k.v} onPress={() => setKons(kons === k.v ? null : k.v)} />)}
          </View>

          <Etiket metin="Kimin için" />
          <View style={styles.cipler}>
            {CINSIYET.map(k => <Chip key={k.v} label={k.l} selected={cins === k.v} onPress={() => setCins(cins === k.v ? null : k.v)} />)}
          </View>

          <Etiket metin="Notalar" aciklama="İsteğe bağlı. Bilmiyorsanız boş bırakın; uygulama yine de çalışır." />
          <View style={[styles.katmanlar, { backgroundColor: c.surfaceAlt }]}>
            {KATMANLAR.map(k => {
              const aktif = katman === k.v;
              return (
                <Pressable key={k.v} onPress={() => setKatman(k.v)} style={[styles.katman, aktif && { backgroundColor: c.surface, borderColor: c.border, borderWidth: StyleSheet.hairlineWidth }]}>
                  <T variant="smallStrong" color={aktif ? 'ink' : 'muted'}>{k.l}{notalar[k.v].length ? ` · ${notalar[k.v].length}` : ''}</T>
                </Pressable>
              );
            })}
          </View>
          <T variant="small" color="subtle" style={{ marginTop: 6 }}>{KATMANLAR.find(k => k.v === katman)!.ipucu}</T>
          {notalar[katman].length ? (
            <View style={styles.cipler}>
              {notalar[katman].map(n => (
                <Pressable key={n} onPress={() => notaCikar(katman, n)} style={[styles.secili, { backgroundColor: c.ink }]} accessibilityLabel={`${n} notasını çıkar`}>
                  <T variant="smallStrong" style={{ color: c.bg }}>{n}</T>
                  <Ionicons name="close" size={13} color={c.bg} />
                </Pressable>
              ))}
            </View>
          ) : null}
          <TextInput
            value={notaMetni}
            onChangeText={t => (/[,;\n]$/.test(t) ? notaEkle(t) : setNotaMetni(t))}
            onSubmitEditing={() => notaEkle(notaMetni)}
            placeholder="Nota yazın, virgülle ayırın"
            placeholderTextColor={c.inkSubtle}
            style={[girdiStil, { marginTop: Spacing.sm }]}
            autoCorrect={false}
            returnKeyType="done"
            blurOnSubmit={false}
          />
          <View style={styles.cipler}>
            {notaOnerileri.map(n => <Chip key={n} label={n} onPress={() => notaEkle(n)} />)}
          </View>

          {!duzenleId ? (
            <View style={[styles.oner, { backgroundColor: c.surface, borderColor: c.border }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.md }}>
                <View style={{ flex: 1 }}>
                  <T variant="bodyStrong">Teninde kataloğuna önerin</T>
                  <T variant="small" color="muted">
                    Notalarını markanın sayfasından doğrulayıp herkes için ekleriz; sizinki de otomatik güncellenir. Kimlik bilginiz gönderilmez.
                  </T>
                </View>
                <Switch value={oner} onValueChange={setOner} trackColor={{ true: c.accent, false: c.border }} />
              </View>
              {oner ? (
                <TextInput
                  value={kaynakUrl}
                  onChangeText={t => { setKaynakUrl(t); setHata(null); }}
                  placeholder="Markanın ürün sayfası (isteğe bağlı)"
                  placeholderTextColor={c.inkSubtle}
                  style={[girdiStil, { marginTop: Spacing.md }]}
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="url"
                />
              ) : null}
            </View>
          ) : null}

          {hata ? <T variant="smallStrong" color="danger" style={{ marginTop: Spacing.lg }}>{hata}</T> : null}
          {!duzenleId && !isPremium ? (
            <T variant="small" color="subtle" style={{ marginTop: Spacing.md }}>{ozelParfumSayisi}/{FREE_CUSTOM_PERFUME_LIMIT} ücretsiz kişisel parfüm</T>
          ) : null}
        </ScrollView>

        <View style={[styles.alt, { paddingBottom: insets.bottom + Spacing.md, borderTopColor: c.border, backgroundColor: c.bg }]}>
          <Button label={duzenleId ? 'Kaydet' : 'Ekle'} icon="checkmark" onPress={kaydet} loading={kaydediliyor} />
        </View>
      </KeyboardAvoidingView>
      <PaywallScreen visible={paywallVisible} onClose={() => setPaywallVisible(false)} />
    </Modal>
  );
}

function Etiket({ metin, zorunlu, aciklama }: { metin: string; zorunlu?: boolean; aciklama?: string }) {
  return (
    <View style={{ marginTop: Spacing.xl, marginBottom: Spacing.sm }}>
      <T variant="bodyStrong">{metin}{zorunlu ? <T variant="bodyStrong" color="accent"> *</T> : null}</T>
      {aciklama ? <T variant="small" color="muted">{aciklama}</T> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  bas: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.md, paddingLeft: Spacing.lg, paddingRight: Spacing.sm, paddingTop: Spacing.lg, paddingBottom: Spacing.sm },
  input: { height: 48, paddingHorizontal: Spacing.md, borderRadius: BorderRadius.md, borderWidth: StyleSheet.hairlineWidth, fontFamily: FontFamilies.regular, fontSize: 15 },
  cipler: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, marginTop: Spacing.sm },
  katmanlar: { flexDirection: 'row', borderRadius: BorderRadius.full, padding: 3 },
  katman: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: BorderRadius.full },
  secili: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: Spacing.md, paddingVertical: 6, borderRadius: BorderRadius.full },
  oner: { marginTop: Spacing['2xl'], padding: Spacing.base, borderRadius: BorderRadius.lg, borderWidth: StyleSheet.hairlineWidth },
  alt: { paddingHorizontal: Spacing.lg, paddingTop: Spacing.md, borderTopWidth: StyleSheet.hairlineWidth },
});
