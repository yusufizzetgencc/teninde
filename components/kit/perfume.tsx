/**
 * Parfüm gösterim bileşenleri.
 * Fotoğraf yok (telif) — her parfüm, koku ailesi renginden üretilen soyut bir şişe silüetiyle temsil edilir.
 */
import { BorderRadius, ScentTypeColors, Spacing } from '@/constants/theme';
import { Parfum } from '@/types';
import { hapticLight } from '@/utils/haptics';
import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, Ellipse, G, Line, LinearGradient as SvgLinearGradient, Path, Polygon, RadialGradient, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { hash, markaYazisi, SEKILLER, siseTasarimi, type Malzeme } from '@/utils/bottleDesign';
import { FamilyDot, T, useTheme } from './index';

/** Marka adı büyük harfle yazılırken hangi kuralın kullanılacağı */
export const brandCaps = (p?: Pick<Parfum, 'mensei' | 'marka'> | null): 'tr' | 'latin' =>
  // Yalnızca Türkçe harf içeren Türk marka adlarında (ör. "Eyüp Sabri" → SABRİ); "Nishane" markanın kendi yazımıyla NISHANE kalır
  p?.mensei === 'TR' && /[çğıöşüÇĞİÖŞÜ]/.test(p.marka ?? '') ? 'tr' : 'latin';

export const familyColor = (tip?: string) => ScentTypeColors[tip ?? ''] ?? '#B9A99A';

// ---------- Şişe ----------
// Kurallar utils/bottleDesign.ts'te (SAF, test edilir): marka = tasarım dili (kapak, malzeme, cam, etiket), niş evler
// tek imza şişe, tasarımcı markalarda seri = şişe, sıvı rengi aileden, koyuluğu ve boyun halkası konsantrasyondan.
// Gerçek şişe/logo kopyalanmaz; marka adı düz yazıyla etikete "kazınır" (büyük boyutlarda).
const METAL: Record<Malzeme, [string, string]> = {
  altin: ['#EBD196', '#A27C3A'],
  gumus: ['#F1EEE9', '#99938B'],
  siyah: ['#45403C', '#151210'],
  fildisi: ['#F7F2EA', '#D6CCBD'],
  ahsap: ['#A4744B', '#5E3D24'],
  tas: ['#BDB7AE', '#77716A'],
};

type BottleInput = Pick<Parfum, 'tip' | 'ikincilTip' | 'isim'> & Partial<Pick<Parfum, 'id' | 'konsantrasyon' | 'nis' | 'marka' | 'mensei'>>;

/** Soyut şişe (kurallar: utils/bottleDesign). sahne: arkada aile renginde hafif ışık (büyük boyutlarda varsayılan) */
export const Bottle = React.memo(function Bottle({ parfum, size = 56, sahne }: { parfum: BottleInput; size?: number; sahne?: boolean }) {
  const hidden = parfum.isim === 'Gizli eşleşme';
  const t = siseTasarimi(hidden ? { isim: '', tip: parfum.tip, konsantrasyon: 'eau_de_parfum' } : parfum);
  const cam = hidden ? 'buzlu' : t.cam;
  const malzeme: Malzeme = hidden ? 'gumus' : t.malzeme;
  const govde = SEKILLER[t.sekil];
  const k = `s${hash(`${parfum.id ?? ''}|${parfum.marka ?? ''}|${parfum.isim}|${size}`)}`;
  const a = familyColor(parfum.tip);
  const b = familyColor(parfum.ikincilTip ?? parfum.tip);
  const siviOp = t.sivi * (cam === 'buzlu' ? 0.7 : cam === 'koyu' ? 0.45 : 1);
  const [m1, m2] = METAL[malzeme];
  const boyunUst = govde.ust - t.boyun;
  const halkaH = t.halka === 'kalin' ? 4.5 : t.halka === 'ince' ? 2.4 : 0;
  const siviUst = govde.ust + (104 - govde.ust) * 0.2;
  const genislik = (govde.sag - govde.sol) * t.en;
  const sahneAcik = sahne ?? size >= 60;

  // Etiket: üstte MARKA, altında parfümün adı/kodu (No. 122, SAUVAGE). Yalnızca okunabilecek boyutta (marka ≥ OKUNUR px,
  // alt satır ≥ OKUNUR_ALT px); uzun marka iki satır; dar şişede sığmazsa dikey yazılır. Ad sığmazsa kısaltılmaz (yanlış
  // ad yazmaktansa) yalnızca marka kalır.
  const OKUNUR = 4.2;
  const OKUNUR_ALT = 3.8;
  const tr = brandCaps(parfum as Parfum) === 'tr';
  const yazi = hidden ? '' : markaYazisi(parfum.marka, tr);
  const altHam = hidden ? '' : parfum.isim.trim();
  const alt = tr ? altHam.toLocaleUpperCase('tr') : altHam.toUpperCase();
  const satirlar = yazi.length > 8 && yazi.includes(' ') ? [yazi.slice(0, yazi.indexOf(' ')), yazi.slice(yazi.indexOf(' ') + 1)] : [yazi];
  const enUzun = Math.max(...satirlar.map(x => x.length), 1);
  const altLen = Math.max(alt.length, 1);
  // Kart/plaka yazıya göre genişler (en fazla gövdenin %90'ı); şerit zaten tam genişlik
  const etiketW = t.etiket === 'serit' ? genislik : Math.min(genislik * 0.9, Math.max(genislik * (t.etiket === 'plaka' ? 0.56 : 0.68), (enUzun * 0.82 * 6.2) / 0.86, (altLen * 0.72 * 4.4) / 0.86));
  const fsYatay = Math.min(7.4, (etiketW * 0.86) / (enUzun * 0.82)); // Manrope Bold büyük harf ≈0.7em + harf aralığı
  const govdeH = 104 - govde.ust;
  const fsDikey = Math.min(7.4, genislik * 0.42, (govdeH * 0.72) / (Math.max(yazi.length, 1) * 0.82));
  const yatay = !!yazi && (size * fsYatay) / 100 >= OKUNUR;
  const dikey = !!yazi && !yatay && (size * fsDikey) / 100 >= OKUNUR;
  const yaziGoster = yatay || dikey;
  const fs = dikey ? fsDikey : fsYatay;
  const satirE = dikey ? [yazi] : satirlar;
  // Alt satır: markadan küçük, ince; sığmıyorsa gösterilmez
  const fsAlt = Math.min(fs * 0.74, dikey ? (govdeH * 0.72) / (altLen * 0.72) : (etiketW * 0.86) / (altLen * 0.72));
  const altGoster = yaziGoster && !!alt && (size * fsAlt) / 100 >= OKUNUR_ALT
    && (!dikey || satirE.length * fs * 1.18 + fsAlt * 1.3 + 7 <= genislik * 0.9);
  // Etiket kendi çerçevesinde (dikeyde -90° döndürülür): lW yazı yönünde uzunluk, lH kalınlık
  const lW = dikey ? Math.max(yazi.length * fs * 0.82, altGoster ? altLen * fsAlt * 0.72 : 0) + 8 : etiketW;
  const lH = yaziGoster ? satirE.length * fs * 1.18 + 5 + (altGoster ? fsAlt * 1.3 + 2 : 0) : t.etiket === 'serit' ? 9 : 11;
  const etiketCy = govde.ust + govdeH * (t.sekil === 'damla' ? 0.6 : 0.5);
  const lX = 50 - lW / 2;
  const lY = etiketCy - lH / 2;
  const altY = lY + 2.5 + satirE.length * fs * 1.18 + 2 + fsAlt * 0.95;
  const don = dikey ? `rotate(-90 50 ${etiketCy})` : undefined;
  const koyu = cam === 'koyu';
  const koyuMetal = malzeme === 'siyah' || malzeme === 'ahsap' || malzeme === 'tas';
  const yaziRenk = t.etiket === 'serit' ? '#FBF8F4' : t.etiket === 'kazima' ? (koyu ? '#F3EEE7' : '#1E1B18') : t.etiket === 'plaka' && koyuMetal ? '#F7F2EA' : '#1E1B18';

  const kapak = () => {
    const y = boyunUst - halkaH;
    const f = `url(#${k}m)`;
    switch (hidden ? 'kup' : t.kapak) {
      case 'sutun': return <Rect x={42} y={y - 24} width={16} height={24} rx={3} fill={f} />;
      case 'kure': return <Circle cx={50} cy={y - 10} r={10} fill={f} />;
      case 'levha': return <Rect x={34} y={y - 11} width={32} height={11} rx={2} fill={f} />;
      case 'disk': return <G><Rect x={45} y={y - 4} width={10} height={4} fill={m2} /><Rect x={35} y={y - 11} width={30} height={7} rx={3.5} fill={f} /></G>;
      case 'kristal': return (
        <G>
          <Polygon points={`38,${y} 62,${y} 66,${y - 10} 56,${y - 20} 44,${y - 20} 34,${y - 10}`} fill={f} />
          <Polygon points={`44,${y - 20} 56,${y - 20} 52,${y - 10} 48,${y - 10}`} fill="#FFFFFF" fillOpacity={0.35} />
          <Line x1={34} y1={y - 10} x2={66} y2={y - 10} stroke="#FFFFFF" strokeOpacity={0.3} strokeWidth={0.8} />
        </G>
      );
      case 'halka': return <G><Rect x={43} y={y - 11} width={14} height={11} rx={2} fill={f} /><Circle cx={50} cy={y - 17} r={5.2} fill="none" stroke={f} strokeWidth={2.6} /></G>;
      case 'blok': return (
        <G>
          <Rect x={38} y={y - 20} width={24} height={20} rx={1.5} fill={f} />
          {malzeme === 'ahsap' ? <><Line x1={42} y1={y - 18} x2={42} y2={y - 2} stroke="#000" strokeOpacity={0.12} /><Line x1={53} y1={y - 18} x2={53} y2={y - 2} stroke="#000" strokeOpacity={0.1} /></> : null}
        </G>
      );
      default: return <Rect x={39} y={y - 16} width={22} height={16} rx={2.5} fill={f} />;
    }
  };

  return (
    <View style={{ width: size, height: size * 1.15 }}>
      <Svg width={size} height={size * 1.15} viewBox="0 0 100 115">
        <Defs>
          <SvgLinearGradient id={`${k}l`} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={a} stopOpacity={siviOp} />
            <Stop offset="1" stopColor={b} stopOpacity={siviOp} />
          </SvgLinearGradient>
          <SvgLinearGradient id={`${k}m`} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={m1} />
            <Stop offset="1" stopColor={m2} />
          </SvgLinearGradient>
          <SvgLinearGradient id={`${k}g`} x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.15} />
            <Stop offset="0.5" stopColor="#FFFFFF" stopOpacity={0} />
            <Stop offset="1" stopColor="#000000" stopOpacity={0.08} />
          </SvgLinearGradient>
          <RadialGradient id={`${k}s`} cx="50" cy="70" r="48" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={a} stopOpacity={0.22} />
            <Stop offset="1" stopColor={a} stopOpacity={0} />
          </RadialGradient>
          <ClipPath id={`${k}c`}>
            <Path d={govde.d} />
          </ClipPath>
        </Defs>
        {sahneAcik ? <Circle cx={50} cy={70} r={48} fill={`url(#${k}s)`} /> : null}
        {/* zemin gölgesi */}
        <Ellipse cx={50} cy={107.5} rx={genislik * 0.46} ry={2.6} fill="#1E1B18" fillOpacity={0.13} />
        <G transform={`translate(50 0) scale(${t.en} 1) translate(-50 0)`}>
          {/* boyun, halka, kapak */}
          <Rect x={44.5} y={boyunUst} width={11} height={t.boyun + 1} fill={koyu ? '#3A3431' : '#D3CCC3'} />
          {halkaH ? <Rect x={42} y={boyunUst - halkaH + 1.2} width={16} height={halkaH} rx={0.8} fill={`url(#${k}m)`} /> : null}
          {kapak()}
          {/* cam */}
          <Path d={govde.d} fill={koyu ? '#2A2522' : '#FFFFFF'} fillOpacity={koyu ? 0.92 : cam === 'buzlu' ? 0.72 : 0.42} />
          <G clipPath={`url(#${k}c)`}>
            {/* sıvı + yüzey çizgisi */}
            <Rect x={0} y={siviUst} width={100} height={115 - siviUst} fill={`url(#${k}l)`} />
            <Rect x={0} y={siviUst} width={100} height={1.2} fill="#FFFFFF" fillOpacity={koyu ? 0.2 : 0.55} />
            {/* kalın cam taban */}
            <Rect x={0} y={97.5} width={100} height={7} fill="#FFFFFF" fillOpacity={koyu ? 0.08 : 0.32} />
            {/* camın hacmi: yanlardan ışık/gölge, içten kalınlık */}
            <Rect x={0} y={0} width={100} height={115} fill={`url(#${k}g)`} />
            <Path d={govde.d} fill="none" stroke="#FFFFFF" strokeOpacity={koyu ? 0.18 : 0.55} strokeWidth={3.2} />
            {/* yansımalar */}
            <Rect x={govde.sol + 3} y={govde.ust + 6} width={3.4} height={(104 - govde.ust) * 0.58} rx={1.7} fill="#FFFFFF" fillOpacity={koyu ? 0.28 : 0.6} />
            <Rect x={govde.sag - 6} y={govde.ust + 10} width={1.4} height={(104 - govde.ust) * 0.3} rx={0.7} fill="#FFFFFF" fillOpacity={koyu ? 0.18 : 0.4} />
            {/* şerit etiket: gövdeyle birlikte ölçeklenir, cama kırpılır */}
            {size >= 34 && t.etiket === 'serit' ? (dikey
              ? <Rect x={50 - lH / 2} y={0} width={lH} height={115} fill={koyu ? '#A8642A' : '#1E1B18'} fillOpacity={0.86} />
              : <Rect x={0} y={lY} width={100} height={lH} fill={koyu ? '#A8642A' : '#1E1B18'} fillOpacity={0.86} />) : null}
          </G>
          <Path d={govde.d} fill="none" stroke={koyu ? '#000000' : a} strokeOpacity={koyu ? 0.5 : 0.5} strokeWidth={1.1} />
        </G>
        {/* etiket (ölçeklenmez: yazı bozulmasın) */}
        {size >= 34 && (t.etiket !== 'kazima' || yaziGoster) ? (
          <G>
            <G transform={don}>
              {t.etiket === 'kart' ? (
                <Rect x={lX} y={lY} width={lW} height={lH} rx={1.5} fill="#FBF8F4" fillOpacity={0.94} />
              ) : t.etiket === 'plaka' ? (
                <Rect x={lX} y={lY} width={lW} height={lH} rx={lH / 2} fill={`url(#${k}m)`} />
              ) : null}
              {yaziGoster ? satirE.map((satir, i) => (
                <SvgText
                  key={i}
                  x={50}
                  y={lY + 2.5 + fs * 0.92 + i * fs * 1.18}
                  fontSize={fs}
                  fontFamily="Manrope_700Bold"
                  fill={yaziRenk}
                  fillOpacity={t.etiket === 'kazima' ? 0.72 : 1}
                  textAnchor="middle"
                  letterSpacing={fs * 0.12}
                >{satir}</SvgText>
              )) : null}
              {altGoster ? (
                <>
                  <Line x1={50 - Math.min(lW * 0.18, 6)} y1={altY - fsAlt * 0.95 - 1} x2={50 + Math.min(lW * 0.18, 6)} y2={altY - fsAlt * 0.95 - 1} stroke={yaziRenk} strokeOpacity={0.35} strokeWidth={0.35} />
                  <SvgText x={50} y={altY} fontSize={fsAlt} fontFamily="Manrope_500Medium" fill={yaziRenk} fillOpacity={t.etiket === 'kazima' ? 0.62 : 0.82} textAnchor="middle" letterSpacing={fsAlt * 0.14}>{alt}</SvgText>
                </>
              ) : null}
            </G>
          </G>
        ) : null}
      </Svg>
    </View>
  );
});

/** Liste satırı: şişe + marka/isim + aile + sağ öğe */
export function PerfumeRow({ parfum, onPress, right, subtitle }: { parfum: Parfum; onPress?: () => void; right?: React.ReactNode; subtitle?: string }) {
  const c = useTheme();
  return (
    <Pressable onPress={onPress ? () => { hapticLight(); onPress(); } : undefined} style={({ pressed }) => [styles.row, { opacity: pressed ? 0.7 : 1, borderBottomColor: c.border }]}>
      <View style={[styles.bottleBox, { backgroundColor: c.surfaceAlt }]}>
        <Bottle parfum={parfum} size={46} />
      </View>
      <View style={{ flex: 1 }}>
        <T variant="overline" caps={brandCaps(parfum)} color="subtle" numberOfLines={1}>{parfum.marka ?? ''}</T>
        <T variant="h3" numberOfLines={1}>{parfum.isim}</T>
        <View style={styles.meta}>
          <FamilyDot family={parfum.tip} />
          <T variant="small" color="muted" numberOfLines={1} style={{ flexShrink: 1 }}>{subtitle ?? `${parfum.tip}${parfum.ikincilTip ? ' · ' + parfum.ikincilTip : ''}`}</T>
          {parfum.ozel ? <OzelRozet /> : null}
        </View>
      </View>
      {right ?? <Ionicons name="chevron-forward" size={18} color={c.inkSubtle} />}
    </Pressable>
  );
}

/** Yatay kaydırma kartı */
export function PerfumeTile({ parfum, onPress, badge, width = 150 }: { parfum: Parfum; onPress?: () => void; badge?: string; width?: number }) {
  const c = useTheme();
  return (
    <Pressable onPress={onPress ? () => { hapticLight(); onPress(); } : undefined} style={({ pressed }) => [{ width, opacity: pressed ? 0.8 : 1 }]}>
      <View style={[styles.tileArt, { backgroundColor: c.surfaceAlt, height: width * 1.1 }]}>
        <Bottle parfum={parfum} size={width * 0.66} />
        {badge ? (
          <View style={[styles.badge, { backgroundColor: c.surface, borderColor: c.border }]}>
            <T variant="smallStrong">{badge}</T>
          </View>
        ) : null}
        {parfum.ozel ? <View style={styles.ozelKose}><OzelRozet /></View> : null}
      </View>
      <T variant="overline" caps={brandCaps(parfum)} color="subtle" numberOfLines={1} style={{ marginTop: Spacing.sm }}>{parfum.marka ?? ''}</T>
      <T variant="bodyStrong" numberOfLines={1}>{parfum.isim}</T>
    </Pressable>
  );
}

/** Kullanıcının kendi eklediği (katalog dışı) parfüm etiketi — "doğrulandı" asla gösterilmez */
export function OzelRozet() {
  const c = useTheme();
  return (
    <View style={[styles.ozel, { backgroundColor: c.accentSoft }]} accessibilityLabel="Sizin eklediğiniz parfüm">
      <Ionicons name="person-outline" size={10} color={c.accent} />
      <T variant="small" color="accent" style={styles.ozelYazi}>Sizin eklediğiniz</T>
    </View>
  );
}

/** Eşleşme yüzdesi rozeti */
export function MatchBadge({ value }: { value: number }) {
  const c = useTheme();
  return (
    <View style={[styles.match, { borderColor: c.accent }]}>
      <T variant="smallStrong" color="accent">%{Math.round(value)}</T>
    </View>
  );
}

const styles = StyleSheet.create({
  ozel: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 6, paddingVertical: 2, borderRadius: BorderRadius.full },
  ozelYazi: { fontSize: 11, lineHeight: 14 },
  ozelKose: { position: 'absolute', left: Spacing.sm, top: Spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingVertical: Spacing.md, borderBottomWidth: StyleSheet.hairlineWidth },
  bottleBox: { width: 60, height: 68, borderRadius: BorderRadius.md, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  tileArt: { borderRadius: BorderRadius.lg, alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: 8, right: 8, paddingHorizontal: 8, paddingVertical: 3, borderRadius: BorderRadius.full, borderWidth: StyleSheet.hairlineWidth },
  match: { borderWidth: 1, borderRadius: BorderRadius.full, paddingHorizontal: 10, paddingVertical: 4 },
});
