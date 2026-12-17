/**
 * Teninde Lab — kişisel kalıcılık eğrisi.
 * Gözlemleri (saat → hissedilen seviye 0–4) tek bir çizgi olarak çizer; Premium karşılaştırmada
 * iki parfüm üst üste gelir. Ölçüm değil GÖZLEM grafiğidir; ekranda bu açıkça yazar.
 */
import { T, useTheme } from '@/components/kit';
import { Spacing } from '@/constants/theme';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Polyline } from 'react-native-svg';

export interface LabSeri {
  etiket: string;
  renk: string;
  noktalar: { saat: number; seviye: number }[];
}

const YUKSEKLIK = 128;
const UST = 10;
const ALT = 18;

export function LabCurve({ seriler, maxSaat }: { seriler: LabSeri[]; maxSaat?: number }) {
  const c = useTheme();
  const [genislik, setGenislik] = useState(0);

  const enSon = Math.max(1, ...seriler.flatMap(s => s.noktalar.map(n => n.saat)));
  const sonSaat = Math.max(4, Math.ceil((maxSaat ?? enSon) / 2) * 2);
  const ciz = genislik > 0;
  const x = (saat: number) => (saat / sonSaat) * (genislik - 8) + 4;
  const y = (seviye: number) => UST + (1 - seviye / 4) * (YUKSEKLIK - UST - ALT);

  const etiketler = [0, sonSaat / 2, sonSaat];

  return (
    <View onLayout={e => setGenislik(e.nativeEvent.layout.width)}>
      <View style={{ height: YUKSEKLIK }}>
        {ciz ? (
          <Svg width={genislik} height={YUKSEKLIK}>
            {[0, 2, 4].map(s => (
              <Line key={s} x1={4} y1={y(s)} x2={genislik - 4} y2={y(s)} stroke={c.border} strokeWidth={StyleSheet.hairlineWidth * 2} />
            ))}
            {seriler.map(s => (
              <React.Fragment key={s.etiket}>
                {s.noktalar.length > 1 ? (
                  <Polyline
                    points={s.noktalar.map(n => `${x(n.saat)},${y(n.seviye)}`).join(' ')}
                    fill="none"
                    stroke={s.renk}
                    strokeWidth={2}
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  />
                ) : null}
                {s.noktalar.map(n => (
                  <Circle key={`${s.etiket}-${n.saat}`} cx={x(n.saat)} cy={y(n.seviye)} r={3.5} fill={s.renk} />
                ))}
              </React.Fragment>
            ))}
          </Svg>
        ) : null}
      </View>
      <View style={styles.eksen}>
        {etiketler.map(s => (
          <T key={s} variant="small" color="subtle">{s === 0 ? 'sıkış' : `${s} sa`}</T>
        ))}
      </View>
      {seriler.length > 1 ? (
        <View style={styles.lejant}>
          {seriler.map(s => (
            <View key={s.etiket} style={styles.lejantSatir}>
              <View style={[styles.nokta, { backgroundColor: s.renk }]} />
              <T variant="small" color="muted" numberOfLines={1}>{s.etiket}</T>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  eksen: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 2 },
  lejant: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.md, marginTop: Spacing.sm },
  lejantSatir: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  nokta: { width: 8, height: 8, borderRadius: 4 },
});
