import parfumData from '../data/parfumler.json';
import {
  getEffectivePH,
  getRecommendationsPure,
  hesaplaDealbreakerCezasi,
  hesaplaNotaProfili,
  hesaplaParfumPHSkoruPure,
  hesaplaPHPure,
  notaEslesir,
  PH_BASE,
  skorlaParfum,
  zenginlestirParfum,
  AGIRLIKLAR,
  benzerlik,
  benzerParfumler,
  FIYAT_SIRA,
  zevkBaglami,
} from '../engine';
import { buildTemporaryProfile } from '../engine';
import { Parfum, UserPreferences } from '../types';

const katalog: Parfum[] = (parfumData.parfumler as unknown as Parfum[]).map(zenginlestirParfum);

const prefs = (over: Partial<UserPreferences> = {}): UserPreferences => ({
  ...buildTemporaryProfile(null, null, null),
  ...over,
});

const mockParfum = (over: Partial<Parfum> = {}): Parfum => zenginlestirParfum({
  id: 'test-1',
  isim: 'Test',
  notalar: { ust: ['bergamot'], orta: ['lavanta'], alt: ['sedir'] },
  tip: 'Ferah',
  mevsim: ['Yaz'],
  cinsiyet: 'unisex',
  yogunluk: 'orta',
  kalicilik: 'orta',
  kullanimAmaci: ['gunluk'],
  iklim: [],
  ortam: 'her_ikisi',
  aktivite: [],
  kiyafetStili: [],
  aciklama: '',
  etiketler: [],
  ...over,
});

describe('Ağırlıklar', () => {
  it('toplam 100 eder', () => {
    expect(Object.values(AGIRLIKLAR).reduce((a, b) => a + b, 0)).toBe(100);
  });
});

describe('hesaplaPHPure (Ten Profili)', () => {
  it('cevap yoksa başlangıç değeri 5.0 ve geniş bir aralık döner', () => {
    const r = hesaplaPHPure(prefs());
    expect(r.tahminiPH).toBe(PH_BASE);
    expect(r.aralikMax! - r.aralikMin!).toBeCloseTo(0.9, 2);
    expect(r.guvenilirlik).toBe(35);
  });

  it('kuru cilt pH tahminini YÜKSELTİR (atopik/kuru cilt literatürü)', () => {
    expect(hesaplaPHPure(prefs({ ciltTipi: 'kuru' })).tahminiPH).toBeGreaterThan(PH_BASE);
    expect(hesaplaPHPure(prefs({ ciltTipi: 'yagli' })).tahminiPH).toBeLessThan(PH_BASE);
  });

  it('su ve beslenme pH tahminini değiştirmez', () => {
    const a = hesaplaPHPure(prefs({ suTuketimi: 'cok', beslenmeAliskanligi: 'asidik' })).tahminiPH;
    expect(a).toBe(PH_BASE);
  });

  it('"emin değilim" güveni artırmaz', () => {
    const base = hesaplaPHPure(prefs()).guvenilirlik;
    expect(hesaplaPHPure(prefs({ gumusOksitlenme: 'emin_degil' })).guvenilirlik).toBe(base);
    expect(hesaplaPHPure(prefs({ gumusOksitlenme: 'asidik' })).guvenilirlik).toBeGreaterThan(base);
  });

  it('anket tahmini %75 güveni asla geçmez ve sonuç sağlıklı aralıkta kalır', () => {
    const r = hesaplaPHPure(prefs({ ciltTipi: 'kuru', terlemeOrani: 'cok', gumusOksitlenme: 'notr_alkali', parfumReaksiyonu: 'tatli_pudrali' }));
    expect(r.guvenilirlik).toBeLessThanOrEqual(75);
    expect(r.tahminiPH).toBeLessThanOrEqual(6.0);
    expect(r.tahminiPH).toBeGreaterThanOrEqual(4.3);
  });

  it('ten profili: yağlı + serin ten → yüksek kalıcılık endeksi', () => {
    const r = hesaplaPHPure(prefs({ ciltTipi: 'yagli', vucutIsisi: 'serin' }));
    expect(r.tenProfili!.kalicilikEndeksi).toBeGreaterThan(60);
  });
});

describe('getEffectivePH', () => {
  it('ölçülmüş değer varsa onu kullanır', () => {
    const p = prefs({ phInfo: { biliyorMu: 'biliyorum', deger: 4.6, tahminiDeger: null, aralik: null } });
    expect(getEffectivePH(p)).toBe(4.6);
  });

  it('kayıtlı eski tahminiDeger yerine cevaplardan yeniden hesaplar (ilk liste hatası)', () => {
    const p = prefs({ ciltTipi: 'kuru', phInfo: { biliyorMu: 'bilmiyorum', deger: null, tahminiDeger: null, aralik: null } });
    expect(getEffectivePH(p)).toBe(hesaplaPHPure(p).tahminiPH);
  });
});

describe('nota eşleştirme', () => {
  it('Türkçe ekleri yakalar, alakasız kelimeleri yakalamaz', () => {
    expect(notaEslesir('Madagaskar vanilyası', ['vanilya'])).toBe(true);
    expect(notaEslesir('Bulgar gülü', ['gül'])).toBe(true);
    expect(notaEslesir('iris kökü', ['isli', 'duman'])).toBe(false);
    expect(notaEslesir('biberiye', ['=biber'])).toBe(false);
    expect(notaEslesir('peru balsamı', ['=bal'])).toBe(false);
    expect(notaEslesir('bal', ['=bal'])).toBe(true);
  });

  it('nota profili narenciye ağırlıklı parfümü tanır', () => {
    const np = hesaplaNotaProfili({ notalar: { ust: ['limon', 'bergamot'], orta: ['neroli'], alt: ['misk'] } });
    expect(np.narenciye).toBeGreaterThan(0.5);
  });
});

describe('hesaplaParfumPHSkoruPure', () => {
  it('uyum eğrisi sürekli (eski modeldeki 80→50 sıçraması yok)', () => {
    const pf = mockParfum();
    const ideal = pf.phUyumu.idealPH;
    const a = hesaplaParfumPHSkoruPure(pf, ideal + 0.35, null).phUyumSkoru;
    const b = hesaplaParfumPHSkoruPure(pf, ideal + 0.36, null).phUyumSkoru;
    expect(Math.abs(a - b)).toBeLessThanOrEqual(1);
  });

  it('kalıcılık modifikasyonu cilt tipine göre', () => {
    expect(hesaplaParfumPHSkoruPure(mockParfum(), 5.0, 'kuru').kalicilikModifikasyonu).toBe(-0.2);
    expect(hesaplaParfumPHSkoruPure(mockParfum(), 5.0, 'yagli').kalicilikModifikasyonu).toBe(0.3);
  });

  it('yağlı ten üst nota performansını kuru tenden yüksek tutar', () => {
    const yagli = hesaplaParfumPHSkoruPure(mockParfum(), 5.0, 'yagli').ustNotaPerformansi;
    const kuru = hesaplaParfumPHSkoruPure(mockParfum(), 5.0, 'kuru').ustNotaPerformansi;
    expect(yagli).toBeGreaterThan(kuru);
  });
});

describe('kırmızı çizgiler', () => {
  it('alt notadaki ihlal üst notadakinden ağır cezalandırılır', () => {
    const alt = hesaplaDealbreakerCezasi(mockParfum({ notalar: { ust: [], orta: [], alt: ['vanilya'] } }), ['Aşırı şekerli']);
    const ust = hesaplaDealbreakerCezasi(mockParfum({ notalar: { ust: ['vanilya'], orta: [], alt: [] } }), ['Aşırı şekerli']);
    expect(alt.ceza).toBeGreaterThan(ust.ceza);
  });

  it('tonka gibi tatlı notaları da yakalar', () => {
    const r = hesaplaDealbreakerCezasi(mockParfum({ notalar: { ust: [], orta: [], alt: ['tonka fasulyesi'] } }), ['Aşırı şekerli']);
    expect(r.kirmiziCizgi).toBe(true);
  });

  it('"aşırı şekerli" diyen kullanıcıya vanilyalı parfüm önerilmez', () => {
    const recs = getRecommendationsPure(katalog, prefs({ kacinilacakNotalar: ['Aşırı şekerli'] }));
    recs.forEach(r => {
      expect(hesaplaDealbreakerCezasi(r.parfum, ['Aşırı şekerli']).kirmiziCizgi).toBe(false);
    });
  });
});

describe('getRecommendationsPure', () => {
  it('maskülen tercih eden kullanıcıya kadın parfümü önermez', () => {
    const recs = getRecommendationsPure(katalog, prefs({ cinsiyetAlgisi: 'maskulen' }));
    expect(recs).toHaveLength(5);
    recs.forEach(r => expect(r.parfum.cinsiyet).not.toBe('kadın'));
  });

  it('her öneri en az bir gerekçe ve 0-100 arası yüzde taşır', () => {
    const recs = getRecommendationsPure(katalog, prefs({ kokuTipleri: ['Odunsu'], aura: 'gizemli', vucutIsisi: 'serin' }));
    recs.forEach(r => {
      expect(r.matchReasons.length).toBeGreaterThan(0);
      expect(r.matchPercentage).toBeGreaterThanOrEqual(0);
      expect(r.matchPercentage).toBeLessThanOrEqual(100);
    });
  });

  it('pH cevapları öneri sırasını gerçekten etkiler (state gecikmesi hatasının regresyonu)', () => {
    const asidik = prefs({ ciltTipi: 'yagli', parfumReaksiyonu: 'eksi_uzaklasir', gumusOksitlenme: 'asidik' });
    const notre = prefs({ ciltTipi: 'yagli', parfumReaksiyonu: 'tatli_pudrali', gumusOksitlenme: 'notr_alkali' });
    const narenciye = katalog.find(p => p.isim === 'Lime Basil & Mandarin')!;
    const gurme = katalog.find(p => p.isim === 'Tobacco Vanille')!;
    const phA = getEffectivePH(asidik);
    const phN = getEffectivePH(notre);
    // Asidik tende narenciye > gurme; nötre yakın tende tersi
    expect(skorlaParfum(narenciye, asidik, phA).phSkor.phUyumSkoru)
      .toBeGreaterThan(skorlaParfum(gurme, asidik, phA).phSkor.phUyumSkoru);
    expect(skorlaParfum(gurme, notre, phN).phSkor.phUyumSkoru)
      .toBeGreaterThan(skorlaParfum(gurme, asidik, phA).phSkor.phUyumSkoru);
  });

  it('sadece kıyafete sıkan kullanıcıda pH kriteri tam puan verir', () => {
    const pf = mockParfum();
    const r = skorlaParfum(pf, prefs({ uygulamaYeri: 'sadece_kiyafet' }), 4.4);
    expect(r.uyumKategorileri.find(k => k.kategori === 'Ten Kimyası')?.uyum).toBe(true);
  });
});

describe('yeni sorular', () => {
  it('bütçe üstündeki parfüm, bütçe içindekine göre daha düşük puan alır', () => {
    const p = prefs({ butceTercihi: 'orta' });
    const ucuz = mockParfum({ fiyatAraligi: 'orta' });
    const pahali = mockParfum({ fiyatAraligi: 'luks' });
    expect(skorlaParfum(ucuz, p, 5.0).score).toBeGreaterThan(skorlaParfum(pahali, p, 5.0).score);
  });

  it('"parfümler bende çabuk uçar" gözlemi kalıcılık endeksini düşürür', () => {
    const kisa = hesaplaPHPure(prefs({ gozlenenKalicilik: 'lt2' })).tenProfili!.kalicilikEndeksi;
    const uzun = hesaplaPHPure(prefs({ gozlenenKalicilik: '6+' })).tenProfili!.kalicilikEndeksi;
    expect(uzun).toBeGreaterThan(kisa);
  });

  it('"hiç dikkat etmedim" cevabı güveni artırmaz', () => {
    expect(hesaplaPHPure(prefs({ parfumReaksiyonu: 'bilmiyorum' })).guvenilirlik).toBe(hesaplaPHPure(prefs()).guvenilirlik);
  });

  it('yoğun baharat ve oud kırmızı çizgileri çalışır', () => {
    const pf = mockParfum({ notalar: { ust: ['pembe biber'], orta: [], alt: ['ud ağacı'] } });
    const r = hesaplaDealbreakerCezasi(pf, ['Yoğun baharat', 'Oud ve reçine']);
    expect(r.ihlalEdilenler).toEqual(['Yoğun baharat', 'Oud ve reçine']);
  });

  it('"fark etmez" cinsiyet tercihi hiçbir parfümü elemez', () => {
    expect(getRecommendationsPure(katalog, prefs({ cinsiyetAlgisi: 'farketmez' }), undefined, katalog.length)).toHaveLength(katalog.length);
  });
});

describe('katmanlama', () => {
  const { LAYERING_RULES, getLayeringSuggestions } = require('../engine');
  it('12 koku ailesinin hepsi için kural vardır', () => {
    const families = Array.from(new Set(katalog.map(p => p.tip)));
    families.forEach(f => expect(LAYERING_RULES[f]).toBeDefined());
  });
  it('her aileden bir parfüm için en az bir öneri çıkar', () => {
    const families = Array.from(new Set(katalog.map(p => p.tip)));
    families.forEach(f => {
      const base = katalog.find(p => p.tip === f)!;
      expect(getLayeringSuggestions(base, katalog).length).toBeGreaterThan(0);
    });
  });
});

describe('katalog bütünlüğü', () => {
  const FAMILIES = ['Çiçeksi', 'Odunsu', 'Ferah', 'Amber', 'Baharatlı', 'Meyvemsi', 'Tatlı', 'Yeşil', 'Oryantal', 'Aquatik', 'Deri', 'Pudralı'];
  it('kimlikler ve marka+isim çiftleri tekildir', () => {
    expect(new Set(katalog.map(p => p.id)).size).toBe(katalog.length);
    expect(new Set(katalog.map(p => `${p.marka}|${p.isim}`)).size).toBe(katalog.length);
  });
  it('her parfümün markası, geçerli ailesi ve en az bir alt notası vardır', () => {
    katalog.forEach(p => {
      expect(p.marka).toBeTruthy();
      expect(FAMILIES).toContain(p.tip);
      expect(p.notalar.alt.length).toBeGreaterThan(0);
      expect(['erkek', 'kadın', 'unisex']).toContain(p.cinsiyet);
    });
  });
  it('doğrulandı olarak işaretlenen her kaydın kaynağı vardır', () => {
    katalog.filter(p => p.dogrulandi).forEach(p => expect(p.kaynak).toMatch(/^https?:\/\//));
  });
  it('her parfümün menşei ve niş bilgisi vardır; yerli ve niş filtreleri boş kalmaz', () => {
    katalog.forEach(p => {
      expect(p.mensei).toMatch(/^[A-Z]{2}$/);
      expect(typeof p.nis).toBe('boolean');
    });
    expect(katalog.filter(p => p.mensei === 'TR').length).toBeGreaterThanOrEqual(5);
    expect(katalog.filter(p => p.nis).length).toBeGreaterThanOrEqual(10);
  });
});

describe('benzerlik ve kişisel zevk', () => {
  const bul = (isim: string) => katalog.find(p => p.isim === isim)!;

  it('bir parfüm kendisine tam benzer; sonuçlar kendisini içermez ve sıralıdır', () => {
    const sauvage = bul('Sauvage');
    expect(benzerlik(sauvage, sauvage).skor).toBeCloseTo(1, 2);
    const list = benzerParfumler(sauvage, katalog, { limit: 8 });
    expect(list.find(s => s.parfum.id === sauvage.id)).toBeUndefined();
    for (let i = 1; i < list.length; i++) expect(list[i - 1].benzerlik).toBeGreaterThanOrEqual(list[i].benzerlik);
  });

  it('benzerlik simetriktir ve 0–1 aralığındadır', () => {
    const a = bul('Aventus');
    const b = bul('Club de Nuit Intense Man');
    expect(benzerlik(a, b).skor).toBeCloseTo(benzerlik(b, a).skor, 5);
    expect(benzerlik(a, b).skor).toBeGreaterThan(0);
    expect(benzerlik(a, b).skor).toBeLessThanOrEqual(1);
  });

  it('notaları neredeyse aynı olan parfümler, alakasızlardan daha benzer bulunur', () => {
    const aventus = bul('Aventus');
    expect(benzerlik(aventus, bul('Club de Nuit Intense Man')).skor).toBeGreaterThan(benzerlik(aventus, bul('Philosykos')).skor);
  });

  it('"daha uygun" yalnızca daha düşük fiyat kademesini döndürür', () => {
    const base = bul('Aventus'); // luks
    benzerParfumler(base, katalog, { dahaUygun: true }).forEach(s => {
      expect(FIYAT_SIRA[s.parfum.fiyatAraligi ?? 'orta']).toBeLessThan(FIYAT_SIRA[base.fiyatAraligi!]);
    });
  });

  it('sevilen parfüme benzeyenlerin puanı artar, sevilen parfümün kendisi tekrar önerilmez', () => {
    const aventus = bul('Aventus');
    const cdn = bul('Club de Nuit Intense Man');
    const temel = prefs({});
    const zevkli = prefs({ sevilenParfumler: [aventus.id] });
    const ph = getEffectivePH(temel);
    const once = skorlaParfum(cdn, temel, ph).matchPercentage;
    const sonra = skorlaParfum(cdn, zevkli, ph, zevkBaglami(katalog, zevkli));
    expect(sonra.matchPercentage).toBeGreaterThanOrEqual(once);
    expect(sonra.matchReasons.join(' ')).toContain('Aventus');
    const recs = getRecommendationsPure(katalog, zevkli, undefined, katalog.length);
    expect(recs.find(r => r.parfum.id === aventus.id)).toBeUndefined();
  });

  it('sevilmeyen parfüme benzeyenlerin puanı düşer ve uyarı eklenir', () => {
    const aventus = bul('Aventus');
    const cdn = bul('Club de Nuit Intense Man');
    const temel = prefs({});
    const zevksiz = prefs({ sevilmeyenParfumler: [aventus.id] });
    const ph = getEffectivePH(temel);
    const once = skorlaParfum(cdn, temel, ph).matchPercentage;
    const sonra = skorlaParfum(cdn, zevksiz, ph, zevkBaglami(katalog, zevksiz));
    expect(sonra.matchPercentage).toBeLessThan(once);
    expect(sonra.uyumKategorileri.some(k => k.kategori === 'Zevkiniz')).toBe(true);
  });
});

// ───────────── 2026-11: günlük alışkanlık motorları ─────────────
import { seriGuncelle, seriDurumu, haftaBasi, KORUMA_MAX } from '../engine/streak';
import { gununSecimi } from '../engine/daily';
import { kokuHafizasi, aylikRapor, zevkNetligi } from '../engine/insights';
import { dolapAnalizi } from '../engine/wardrobe';
import { soruyuAyristir, danismanCevabi, butceKademesi } from '../engine/advisor';
import { StreakData, PerformanceLog } from '../types';

const bosSeri: StreakData = { currentStreak: 0, longestStreak: 0, lastSOTDDate: null, totalSOTDs: 0, badges: [] };

describe('seri ve seri koruma', () => {
  it('ardışık günlerde artar, aynı gün değişmez', () => {
    let s = seriGuncelle(bosSeri, '2026-11-02').data;
    s = seriGuncelle(s, '2026-11-03').data;
    expect(s.currentStreak).toBe(2);
    expect(seriGuncelle(s, '2026-11-03').data.currentStreak).toBe(2);
  });
  it('tek gün atlanırsa koruma hakkı harcanır ve seri sürer; ikinci atlamada sıfırlanır', () => {
    let s = seriGuncelle(bosSeri, '2026-11-02').data; // pazartesi → hak 1
    s = seriGuncelle(s, '2026-11-03').data;
    const r = seriGuncelle(s, '2026-11-05'); // 4'ü atlandı
    expect(r.korumaKullanildi).toBe(true);
    expect(r.data.currentStreak).toBe(3);
    expect(r.data.korunanGunler).toContain('2026-11-04');
    expect(seriGuncelle(r.data, '2026-11-07').data.currentStreak).toBe(1); // hak bitti
  });
  it('hak her pazartesi yenilenir ve birikmez', () => {
    expect(haftaBasi('2026-11-08')).toBe('2026-11-02'); // pazar → o haftanın pazartesisi
    const s = seriGuncelle({ ...bosSeri, korumaHakki: 0, korumaYenilenme: '2026-10-26' }, '2026-11-03').data;
    expect(s.korumaHakki).toBe(KORUMA_MAX);
  });
  it('seriDurumu dünkü kayıtta riskte, iki gün önce + hak varsa kurtarılabilir', () => {
    const s = { ...bosSeri, currentStreak: 5, lastSOTDDate: '2026-11-03', korumaHakki: 1, korumaYenilenme: '2026-11-02' };
    expect(seriDurumu(s, '2026-11-04')).toMatchObject({ gunler: 5, riskte: true, kurtarilabilir: false });
    expect(seriDurumu(s, '2026-11-05')).toMatchObject({ riskte: true, kurtarilabilir: true });
    expect(seriDurumu(s, '2026-11-07').gunler).toBe(0);
  });
});

describe('günün seçimi', () => {
  const bul = (isim: string) => katalog.find(p => p.isim === isim)!;
  const dolap = ['Light Blue pour Homme', 'Tobacco Vanille', 'Acqua di Giò', 'Ombré Leather'].map(bul);
  const p0 = prefs({});
  const ph = getEffectivePH(p0);

  it('soğuk havada yoğun, sıcak havada hafif parfüm öne çıkar', () => {
    const soguk = gununSecimi({ adaylar: dolap, prefs: p0, ph, etkinlik: 'gunluk', hava: { sicaklik: 3, nem: 50 }, tarih: new Date(2026, 0, 10) });
    const sicak = gununSecimi({ adaylar: dolap, prefs: p0, ph, etkinlik: 'gunluk', hava: { sicaklik: 32, nem: 40 }, tarih: new Date(2026, 6, 10) });
    expect(soguk[0].parfum.yogunluk).not.toBe('hafif');
    expect(sicak[0].parfum.yogunluk).toBe('hafif');
  });
  it('spor için yoğun parfüm seçilmez', () => {
    const r = gununSecimi({ adaylar: dolap, prefs: p0, ph, etkinlik: 'spor', hava: { sicaklik: 18, nem: 50 } });
    expect(r[0].parfum.yogunluk).not.toBe('yogun');
  });
  it('dün sıkılan parfüm, eşdeğer bir alternatif varken geri planda kalır', () => {
    const tarih = new Date(2026, 10, 10);
    const ilk = gununSecimi({ adaylar: dolap, prefs: p0, ph, etkinlik: 'gunluk', tarih })[0].parfum;
    const sonra = gununSecimi({ adaylar: dolap, prefs: p0, ph, etkinlik: 'gunluk', tarih, gecmis: [{ parfumId: ilk.id, date: '2026-11-09' }] });
    expect(sonra[0].parfum.id).not.toBe(ilk.id);
  });
  it('puanlar 0–100 aralığında ve her seçimin en az bir gerekçesi var', () => {
    gununSecimi({ adaylar: dolap, prefs: p0, ph, etkinlik: 'is', hava: { sicaklik: 15, nem: 60 }, dolaptan: true }).forEach(s => {
      expect(s.puan).toBeGreaterThanOrEqual(0);
      expect(s.puan).toBeLessThanOrEqual(100);
      expect(s.gerekceler.length).toBeGreaterThan(0);
    });
  });
});

describe('koku hafızası ve rapor', () => {
  const a = katalog[0], b = katalog[1];
  const kayit = [
    { parfumId: a.id, date: '2026-11-02' }, { parfumId: a.id, date: '2026-11-03' }, { parfumId: b.id, date: '2026-11-04' },
    { parfumId: a.id, date: '2026-10-05' },
  ];
  const log = (id: string, date: string, longevity: number, compliment = false): PerformanceLog => ({ id: date, parfumId: id, date, longevity, compliment, personalRating: 7, createdAt: date });
  const loglar = [log(a.id, '2026-11-02', 5, true), log(a.id, '2026-11-03', 4), log(b.id, '2026-11-04', 2)];

  it('en çok kullanılanı ve en uzun kalanı bulur; yetersiz veride null döner', () => {
    const h = kokuHafizasi(kayit, loglar, katalog);
    expect(h.enCok[0].parfum.id).toBe(a.id);
    expect(h.enCok[0].deger).toBe(3);
    expect(h.enUzunKalan?.parfum.id).toBe(a.id); // b'nin tek değerlendirmesi var → dahil değil
    expect(h.iltifatSampiyonu?.deger).toBe(0.5);
    expect(kokuHafizasi([], [], katalog).enUzunKalan).toBeNull();
  });
  it('aylık rapor yalnız o ayı sayar ve önceki ayla kıyaslar', () => {
    const r = aylikRapor(2026, 11, kayit, loglar, katalog);
    expect(r.toplamGun).toBe(3);
    expect(r.oncekiAyFarki).toBe(2);
    expect(r.iltifatSayisi).toBe(1);
    expect(r.ortalamaKalicilik).toBeCloseTo(3.7, 1);
  });
  it('zevk netliği 0–100 ve geri bildirimle artar', () => {
    const az = zevkNetligi(prefs({}), 0).yuzde;
    const cok = zevkNetligi(prefs({ sevilenParfumler: katalog.slice(0, 6).map(p => p.id), sevilmeyenParfumler: katalog.slice(6, 10).map(p => p.id) }), 10).yuzde;
    expect(cok).toBeGreaterThan(az);
    expect(cok).toBeLessThanOrEqual(100);
  });
});

describe('dolap analizi', () => {
  it('eksik mevsimi bulur ve sıradaki alım onu kapatır, sahip olunanı önermez', () => {
    const yazlik = katalog.filter(p => (p.mevsim ?? []).length === 2 && p.mevsim!.includes('Yaz') && p.mevsim!.includes('İlkbahar')).slice(0, 2);
    const p0 = prefs({});
    const a = dolapAnalizi(yazlik, katalog, p0, getEffectivePH(p0));
    expect(a.eksikler.some(e => e.tur === 'mevsim')).toBe(true);
    const hedef = a.eksikler[0];
    a.siradakiAlim.forEach(s => {
      expect(yazlik.find(y => y.id === s.parfum.id)).toBeUndefined();
      if (hedef.tur === 'mevsim') expect(s.parfum.mevsim).toContain(hedef.anahtar);
    });
  });
});

describe('koku danışmanı', () => {
  it('hediye, cinsiyet ve bütçeyi anlar', () => {
    const n = soruyuAyristir("Anneme 3.000 TL'ye hediye ne alayım?", katalog);
    expect(n.tur).toBe('hediye');
    expect(n.hediyeProfil).toBe('kadın');
    expect(n.butceTL).toBe(3000);
    expect(n.butce).toBe('orta');
  });
  it('etkinliği ve dolap kaynağını anlar', () => {
    const n = soruyuAyristir('Cumartesi düğüne gidiyorum, dolabımdan ne sıkayım?', katalog);
    expect(n.tur).toBe('kendim');
    expect(n.etkinlik).toBe('ozel');
    expect(n.kaynak).toBe('dolap');
  });
  it('"X\'e benzer" isteğinde parfümü tanır ve benzerlerini bütçeye göre döner', () => {
    const n = soruyuAyristir("Aventus'a benzeyen daha uygun bir şey", katalog);
    expect(n.tur).toBe('benzer');
    expect(n.benzerine?.isim).toBe('Aventus');
    const p0 = prefs({});
    const c = danismanCevabi(n, { katalog, dolap: [], prefs: p0, ph: getEffectivePH(p0) });
    expect(c.oneriler.length).toBeGreaterThan(0);
    c.oneriler.forEach(o => expect(['ekonomik']).toContain(o.parfum.fiyatAraligi));
  });
  it('hediye önerileri alıcı profiline uyar (erkeğe feminen önermez)', () => {
    const n = soruyuAyristir('Babama doğum günü için parfüm hediye etmek istiyorum', katalog);
    const p0 = prefs({});
    const c = danismanCevabi(n, { katalog, dolap: [], prefs: p0, ph: getEffectivePH(p0) });
    expect(c.oneriler.length).toBeGreaterThan(0);
    c.oneriler.forEach(o => expect(o.parfum.cinsiyet).not.toBe('kadın'));
  });
  it('anlamadığı soruda örnek sorularla yardım eder', () => {
    const c = danismanCevabi(soruyuAyristir('merhaba', katalog), { katalog, dolap: [], prefs: prefs({}), ph: 5 });
    expect(c.oneriler).toHaveLength(0);
    expect(c.devam.length).toBeGreaterThan(0);
  });
  it('bütçe kademeleri', () => {
    expect(butceKademesi(1000)).toBe('ekonomik');
    expect(butceKademesi(6000)).toBe('premium');
    expect(butceKademesi(20000)).toBe('luks');
  });
});

// ───────────── Bildirim planı ─────────────
import { bildirimPlani, SESSIZ_BAS, SESSIZ_BIT } from '../services/notificationPlan';
import { NotificationPreferences } from '../types';

describe('bildirim planı', () => {
  const ayar: NotificationPreferences = { enabled: true, weatherSuggestions: true, specialDayReminders: true, dailyMoodCheck: false, discoveryTips: true, reminderTime: '09:00', sabah: true, aksam: true, seri: true, haftalik: true, aylik: true, azalan: true };
  const p0 = prefs({});
  const dolap = katalog.slice(0, 4);
  const temel = { prefs: p0, ph: getEffectivePH(p0), dolap, katalog, gecmis: [] as { parfumId: string; date: string }[], seri: 0, isim: 'Yusuf' };

  it('geri çağırma: sabah açıkken 7 ve 14. gün 19:00, sabah kapalıyken 3. gün de; kapatılabilir', () => {
    const simdi = new Date(2026, 10, 10, 12, 0);
    const geri = bildirimPlani({ ...temel, ayar, simdi }).filter(b => b.tur === 'geri');
    expect(geri.map(b => b.id)).toEqual(['teninde_geri_7', 'teninde_geri_14']);
    expect(geri[0].tarih).toEqual(new Date(2026, 10, 17, 19, 0));
    expect(geri[1].tarih).toEqual(new Date(2026, 10, 24, 19, 0));
    const sabahsiz = bildirimPlani({ ...temel, ayar: { ...ayar, sabah: false }, simdi }).filter(b => b.tur === 'geri');
    expect(sabahsiz.map(b => b.id)).toEqual(['teninde_geri_3', 'teninde_geri_7', 'teninde_geri_14']);
    expect(sabahsiz[0].govde).toMatch(/^Yusuf, dolabınızdan/);
    expect(bildirimPlani({ ...temel, ayar: { ...ayar, geri: false }, simdi }).filter(b => b.tur === 'geri')).toHaveLength(0);
  });

  it('ana anahtar kapalıysa hiçbir şey planlanmaz', () => {
    expect(bildirimPlani({ ...temel, ayar: { ...ayar, enabled: false }, simdi: new Date(2026, 10, 10, 7, 0) })).toHaveLength(0);
  });

  it('sabah: 7 gün, dolaptan isimli öneri; aynı parfüm üst üste iki gün önerilmez', () => {
    const plan = bildirimPlani({ ...temel, ayar, simdi: new Date(2026, 10, 10, 7, 0) });
    const sabah = plan.filter(b => b.tur === 'sabah');
    expect(sabah).toHaveLength(7);
    expect(sabah[0].baslik).toMatch(/^Yusuf, bugün /);
    for (let i = 1; i < sabah.length; i++) expect(sabah[i].baslik).not.toBe(sabah[i - 1].baslik);
  });

  it('bugünün sabahı geçmişse veya bugün kayıt varsa bugüne sabah bildirimi yok', () => {
    const gec = bildirimPlani({ ...temel, ayar, simdi: new Date(2026, 10, 10, 11, 0) }).filter(b => b.tur === 'sabah');
    expect(gec).toHaveLength(6);
    const kayitli = bildirimPlani({ ...temel, ayar, simdi: new Date(2026, 10, 10, 7, 0), gecmis: [{ parfumId: dolap[0].id, date: '2026-11-10' }] }).filter(b => b.tur === 'sabah');
    expect(kayitli).toHaveLength(6);
  });

  it('akşam değerlendirmesi yalnızca bugün kayıt varsa; seri hatırlatması yalnızca kayıt yoksa ve seri ≥ 2', () => {
    const kayitli = bildirimPlani({ ...temel, ayar, simdi: new Date(2026, 10, 10, 12, 0), seri: 5, gecmis: [{ parfumId: dolap[0].id, date: '2026-11-10' }] });
    expect(kayitli.some(b => b.tur === 'aksam')).toBe(true);
    expect(kayitli.some(b => b.tur === 'seri')).toBe(false);
    const kayitsiz = bildirimPlani({ ...temel, ayar, simdi: new Date(2026, 10, 10, 12, 0), seri: 5 });
    expect(kayitsiz.some(b => b.tur === 'aksam')).toBe(false);
    expect(kayitsiz.find(b => b.tur === 'seri')?.baslik).toContain('5 günlük');
    expect(bildirimPlani({ ...temel, ayar, simdi: new Date(2026, 10, 10, 12, 0), seri: 1 }).some(b => b.tur === 'seri')).toBe(false);
  });

  it('haftalık pazar 19:00, aylık gelecek ayın 1i 10:00; tür kapatılınca planlanmaz', () => {
    const plan = bildirimPlani({ ...temel, ayar, simdi: new Date(2026, 10, 10, 12, 0) }); // 10 Kasım 2026 salı
    const h = plan.find(b => b.tur === 'haftalik')!;
    expect(h.tarih.getDay()).toBe(0);
    expect(h.tarih.getHours()).toBe(19);
    const a = plan.find(b => b.tur === 'aylik')!;
    expect([a.tarih.getMonth(), a.tarih.getDate(), a.tarih.getHours()]).toEqual([11, 1, 10]);
    expect(a.baslik).toContain('Kasım');
    expect(bildirimPlani({ ...temel, ayar: { ...ayar, haftalik: false }, simdi: new Date(2026, 10, 10, 12, 0) }).some(b => b.tur === 'haftalik')).toBe(false);
  });

  it('sessiz saatlere (22:00–08:00) hiçbir şey düşmez; erken sabah saati 08:00e çekilir', () => {
    const plan = bildirimPlani({ ...temel, ayar: { ...ayar, reminderTime: '06:00' }, simdi: new Date(2026, 10, 10, 5, 0) });
    plan.forEach(b => { expect(b.tarih.getHours()).toBeGreaterThanOrEqual(SESSIZ_BIT); expect(b.tarih.getHours()).toBeLessThan(SESSIZ_BAS); });
  });

  it('dolap yoksa sabah bildirimi genel metinle gelir', () => {
    const plan = bildirimPlani({ ...temel, dolap: [], ayar, simdi: new Date(2026, 10, 10, 7, 0) });
    expect(plan.find(b => b.tur === 'sabah')?.baslik).toBe('Günaydın');
  });
});

// ───────────── Arkadaş uyumu ─────────────
import { profilKodu, kodCoz, kokuUyumu } from '../engine/friend';

describe('arkadaş uyumu', () => {
  const ben = prefs({ userName: 'Yusuf İzzet', aura: 'gizemli', kokuTipleri: ['Odunsu', 'Amber'], sevilenParfumler: [katalog[0].id] });
  it('profil kodu Türkçe karakterlerle gidip gelir ve kişisel veri taşımaz', () => {
    const kod = profilKodu(ben, 4.9, true);
    expect(kod.startsWith('TEN1-')).toBe(true);
    const c = kodCoz(`  ${kod}\n`)!;
    expect(c.ad).toBe('Yusuf');
    expect(c.aileler).toEqual(['Odunsu', 'Amber']);
    expect(JSON.stringify(c)).not.toMatch(/ciltTipi|kacinilacak|butce/);
    expect(kodCoz(profilKodu(ben, 4.9, false))!.ad).toBeUndefined();
  });
  it('bozuk kodda null döner', () => {
    expect(kodCoz('merhaba')).toBeNull();
    expect(kodCoz('TEN1-!!!')).toBeNull();
  });
  it('aynı zevk yüksek, farklı zevk düşük uyum verir; hediye önerisi döner', () => {
    const ayni = kokuUyumu(ben, 4.9, kodCoz(profilKodu(ben, 4.9, false))!, katalog);
    const farkli = kokuUyumu(ben, 4.9, { v: 1, ph: 5.8, aura: 'dinamik', aileler: ['Ferah', 'Aquatik'], sevilen: [], cinsiyet: null }, katalog);
    expect(ayni.yuzde).toBeGreaterThan(farkli.yuzde);
    expect(ayni.yuzde).toBeGreaterThanOrEqual(75);
    expect(farkli.onaHediye.length).toBeGreaterThan(0);
    expect(ayni.ikiniziUyan.length).toBe(4);
  });
});

// ───────────── Widget verisi ─────────────
import { widgetVerisi } from '../services/widgetPlan';

describe('widget verisi', () => {
  const simdi = new Date(2026, 10, 27, 14, 0);
  const temel = { simdi, prefs: prefs({ userName: 'Yusuf İzzet' }), ph: 5.0, katalog, gecmis: [] as { parfumId: string; date: string }[], seri: 3, seriTarih: '2026-11-26' };
  it('dolap varsa 7 gün dolaptan, art arda aynı parfüm olmadan seçer', () => {
    const dolap = katalog.slice(0, 4);
    const v = widgetVerisi({ ...temel, dolap });
    expect(v.gunler).toHaveLength(7);
    expect(v.gunler[0].tarih).toBe('2026-11-27');
    expect(v.gunler.every(g => dolap.some(p => p.id === g.parfumId))).toBe(true);
    for (let i = 1; i < 7; i++) expect(v.gunler[i].parfumId).not.toBe(v.gunler[i - 1].parfumId);
    expect(v.ad).toBe('Yusuf');
    expect(v.dolaptan).toBe(true);
  });
  it('bugünün seçimi ekrandan gelenle ezilir; bugünkü kayıt yansır', () => {
    const p = katalog[10];
    const v = widgetVerisi({ ...temel, dolap: [], bugunSecim: { parfum: p, gerekce: 'Test gerekçesi' }, gecmis: [{ parfumId: katalog[3].id, date: '2026-11-27' }] });
    expect(v.gunler[0].parfumId).toBe(p.id);
    expect(v.gunler[0].gerekce).toBe('Test gerekçesi');
    expect(v.kayit?.parfumId).toBe(katalog[3].id);
    expect(v.dolaptan).toBe(false);
  });
});

describe('danışman hediye notu', () => {
  it('hediye kartları kullanıcının teninden söz etmez', () => {
    const { danismanCevabi, soruyuAyristir } = require('../engine/advisor');
    const c = danismanCevabi(soruyuAyristir("Anneme 3.000 TL'ye hediye ne alayım?", katalog), { katalog, dolap: [], prefs: prefs({}), ph: 5.0 });
    expect(c.oneriler.length).toBeGreaterThan(0);
    c.oneriler.forEach((o: { not: string }) => expect(o.not).not.toMatch(/ten/i));
  });
});

// ───────────── Öğrenen motor ─────────────
import { kisiselModel, ogrenmeDuzeltmesi, beklenenKalicilik, OGRENME_MAX, OgrenmeGirdisi } from '../engine/learning';
import { skorlaParfum as skorlaPF } from '../engine/scoring';
import { zevkBaglami as zevkB } from '../engine/similarity';

describe('öğrenen motor', () => {
  const odunsu = katalog.filter(p => p.tip === 'Odunsu');
  const ferah = katalog.filter(p => p.tip === 'Ferah');
  const temelPrefs = prefs({});
  const g = (over: Partial<OgrenmeGirdisi> = {}): OgrenmeGirdisi => ({
    bugun: '2026-11-27', katalog, prefs: temelPrefs, ph: 5.0, dolap: [], favoriler: [], gunluk: [], degerlendirmeler: [], gecilenler: [], reddedilen: [], ...over,
  });
  const log = (parfumId: string, longevity: number, extra: Partial<{ compliment: boolean; personalRating: number; date: string }> = {}) => ({
    id: parfumId + longevity + Math.random(), parfumId, date: extra.date ?? '2026-11-20', longevity, compliment: extra.compliment ?? false,
    personalRating: extra.personalRating ?? 6, createdAt: '2026-11-20',
  });

  it('veri yokken hiçbir şeyi değiştirmez', () => {
    const m = kisiselModel(g());
    expect(m.sinyalSayisi).toBe(0);
    expect(ogrenmeDuzeltmesi(odunsu[0], m).delta).toBe(0);
  });

  it('sık seçilen aileye yatkınlık öğrenir ve o aileyi öne alır', () => {
    const gunluk = odunsu.slice(0, 4).flatMap((p, i) => [{ parfumId: p.id, date: `2026-11-${10 + i}` }, { parfumId: p.id, date: `2026-11-${20 + i}` }]);
    const m = kisiselModel(g({ gunluk, dolap: [odunsu[0].id] }));
    expect(m.aileEgilim.Odunsu!).toBeGreaterThan(0.35);
    expect(m.tespitler.some(t => t.id === 'aile:Odunsu' && t.yon === 1)).toBe(true);
    const yeniOdunsu = odunsu[5];
    expect(ogrenmeDuzeltmesi(yeniOdunsu, m).delta).toBeGreaterThan(ogrenmeDuzeltmesi(ferah[0], m).delta);
  });

  it('ten kalibrasyonu: beklenenden uzun kalan aile puan ve ten gerekçesi kazanır', () => {
    const secilen = odunsu.slice(0, 3);
    secilen.forEach(p => expect(beklenenKalicilik(p, temelPrefs, 5.0)).toBeLessThan(5));
    const m = kisiselModel(g({ degerlendirmeler: secilen.map(p => log(p.id, 5)) }));
    expect(m.kalicilik.Odunsu!.sapma).toBeGreaterThan(0);
    expect(m.tespitler.find(t => t.id === 'kalicilik:Odunsu')!.metin).toMatch(/uzun kalıyor/);
    const e = ogrenmeDuzeltmesi(odunsu[4], m);
    expect(e.delta).toBeGreaterThan(0);
    expect(e.ten).toBe(true);
  });

  it('kısa kalan aile için uyarı verir', () => {
    const m = kisiselModel(g({ degerlendirmeler: ferah.slice(0, 3).map(p => log(p.id, 1)) }));
    const e = ogrenmeDuzeltmesi(ferah[4], m);
    expect(e.delta).toBeLessThan(0);
    expect(e.uyari).toMatch(/kısa kalıyor/);
  });

  it('"Bu doğru değil" denen tespitin etkisi kalkar', () => {
    const degerlendirmeler = odunsu.slice(0, 3).map(p => log(p.id, 5));
    const m = kisiselModel(g({ degerlendirmeler, reddedilen: ['kalicilik:Odunsu', 'kalicilik:genel'] }));
    expect(m.kalicilik.Odunsu).toBeUndefined();
    expect(m.tespitler.some(t => t.id === 'kalicilik:Odunsu')).toBe(false);
  });

  it('eski sinyal yenisinden zayıftır ve toplam etki sınırlıdır', () => {
    const yeni = kisiselModel(g({ gunluk: odunsu.slice(0, 3).map(p => ({ parfumId: p.id, date: '2026-11-25' })) }));
    const eski = kisiselModel(g({ gunluk: odunsu.slice(0, 3).map(p => ({ parfumId: p.id, date: '2026-03-01' })) }));
    expect(yeni.aileEgilim.Odunsu!).toBeGreaterThan(eski.aileEgilim.Odunsu ?? 0);
    const asiri = kisiselModel(g({
      dolap: odunsu.map(p => p.id), favoriler: odunsu.map(p => p.id),
      degerlendirmeler: odunsu.map(p => log(p.id, 5, { compliment: true, personalRating: 10 })),
    }));
    odunsu.forEach(p => expect(Math.abs(ogrenmeDuzeltmesi(p, asiri).delta)).toBeLessThanOrEqual(OGRENME_MAX));
  });

  it('etkinliğe göre aile tercihini öğrenir', () => {
    const gunluk = ferah.slice(0, 3).map((p, i) => ({ parfumId: p.id, date: `2026-11-2${i}`, etkinlik: 'is' as const }));
    const m = kisiselModel(g({ gunluk }));
    expect(m.baglam.is!.Ferah!).toBeGreaterThanOrEqual(0.5);
    expect(m.tespitler.some(t => t.tur === 'baglam')).toBe(true);
    expect(ogrenmeDuzeltmesi(ferah[4], m, 'is').delta).toBeGreaterThan(ogrenmeDuzeltmesi(ferah[4], m).delta);
  });

  it('iltifat aldığı parfüme benzeyenleri öne alır', () => {
    const m = kisiselModel(g({ degerlendirmeler: [log(odunsu[0].id, 3, { compliment: true, personalRating: 9 })] }));
    expect(m.iltifatli).toContain(odunsu[0].id);
    const adaylar = katalog.filter(p => p.id !== odunsu[0].id).map(p => ({ p, e: ogrenmeDuzeltmesi(p, m) }));
    expect(adaylar.some(x => /İltifat aldığınız/.test(x.e.gerekce ?? ''))).toBe(true);
  });

  it('puanlamaya bağlıdır: öğrenilen aile eşleşme yüzdesini yükseltir', () => {
    const gunluk = odunsu.slice(0, 4).flatMap((p, i) => [{ parfumId: p.id, date: `2026-11-1${i}` }, { parfumId: p.id, date: `2026-11-2${i}` }]);
    const m = kisiselModel(g({ gunluk, degerlendirmeler: odunsu.slice(0, 3).map(p => log(p.id, 5)) }));
    const hedef = odunsu[6];
    const once = skorlaPF(hedef, temelPrefs, 5.0).matchPercentage;
    const sonra = skorlaPF(hedef, temelPrefs, 5.0, zevkB(katalog, temelPrefs, m)).matchPercentage;
    expect(sonra).toBeGreaterThan(once);
  });
});

// ───────────── Kişisel danışman (sohbet hafızası, yeni soru türleri) ─────────────
import { danismanCevabi as dc, soruyuAyristir as sa } from '../engine/advisor';
import { kisiselModel as km } from '../engine/learning';

describe('kişisel koku danışmanı', () => {
  const p0 = prefs({ userName: 'Yusuf', ciltTipi: 'kuru' } as any);
  const ph = getEffectivePH(p0);
  const ctx = (over: any = {}) => ({ katalog, dolap: [], prefs: p0, ph, ...over });
  const sor = (metin: string, over: any = {}) => dc(sa(metin, katalog), ctx(over));
  const tamDao = katalog.find(p => p.isim === 'Tam Dao')!;
  const explorer = katalog.find(p => p.isim === 'Explorer')!;

  it('tek parfüm sorusuna teninize göre cevap verir', () => {
    const n = sa('Tam Dao bana uyar mı?', katalog);
    expect(n.tur).toBe('parfum');
    const c = dc(n, ctx());
    expect(c.metin).toMatch(/Tam Dao.*%\d+/);
    expect(c.oneriler[0].parfum.id).toBe(tamDao.id);
  });

  it('iki parfümü karşılaştırır', () => {
    const n = sa('Tam Dao mu Explorer mı, akşam için?', katalog);
    expect(n.tur).toBe('karsilastir');
    const c = dc(n, ctx());
    expect(c.oneriler.map(o => o.parfum.id).sort()).toEqual([tamDao.id, explorer.id].sort());
    expect(c.metin).toMatch(/daha iyi bir seçim/);
  });

  it('bilgi sorusunu ten profiline göre cevaplar', () => {
    const n = sa('Parfümün kalıcılığını nasıl artırırım?', katalog);
    expect(n.tur).toBe('bilgi');
    expect(dc(n, ctx()).metin).toMatch(/kuru/);
  });

  it('"başka" önceki önerileri tekrarlamaz ve bağlamı korur', () => {
    const ilk = sor('Yaz için ferah bir parfüm öner');
    expect(ilk.oneriler.length).toBeGreaterThan(0);
    const ikinci = sor('başka', { onceki: ilk.durum });
    expect(ikinci.oneriler.length).toBeGreaterThan(0);
    const once = new Set(ilk.oneriler.map(o => o.parfum.id));
    ikinci.oneriler.forEach(o => expect(once.has(o.parfum.id)).toBe(false));
    expect(ikinci.durum!.niyet.mevsim).toBe('Yaz');
  });

  it('hediye sohbetinde "daha uygun fiyatlı" hediye olarak kalır ve kademeyi düşürür', () => {
    const ilk = sor("Anneme 5.000 TL'ye hediye ne alayım?");
    const ikinci = sor('daha uygun fiyatlı', { onceki: ilk.durum });
    expect(ikinci.durum!.niyet.tur).toBe('hediye');
    const sira: Record<string, number> = { ekonomik: 0, orta: 1, premium: 2, luks: 3 };
    const ilkMaks = Math.max(...ilk.oneriler.map(o => sira[o.parfum.fiyatAraligi ?? 'orta']));
    ikinci.oneriler.forEach(o => expect(sira[o.parfum.fiyatAraligi ?? 'orta']).toBeLessThan(ilkMaks));
  });

  it('"bunlardan hangisi akşam için" önceki önerilerden seçer', () => {
    const ilk = sor('Sonbahar için odunsu bir parfüm öner');
    const ikinci = sor('Bunlardan hangisi akşam için?', { onceki: ilk.durum });
    const once = new Set(ilk.oneriler.map(o => o.parfum.id));
    expect(ikinci.oneriler.length).toBeGreaterThan(0);
    ikinci.oneriler.forEach(o => expect(once.has(o.parfum.id)).toBe(true));
    expect(ikinci.metin).toMatch(/akşam için en iyisi/);
  });

  it('öğrenilenleri cevaba yansıtır (iltifat aldığı parfüm, "beni tanıyor musun")', () => {
    const log = { id: 'x', parfumId: tamDao.id, date: '2026-11-20', longevity: 5, compliment: true, personalRating: 10, createdAt: '2026-11-20' };
    const model = km({ bugun: '2026-11-27', katalog, prefs: p0, ph, dolap: [tamDao.id], favoriler: [], gunluk: [], degerlendirmeler: [log], gecilenler: [], reddedilen: [] });
    const zevk = { sevilenler: [], sevilmeyenler: [], ogrenme: model };
    const c = sor('Bugün dolabımdan ne sıkayım?', { dolap: [tamDao], zevk, degerlendirmeler: [log], tarih: new Date(2026, 10, 27, 10) });
    expect(c.metin).toMatch(/iltifat/);
    const ben = sor('Beni ne kadar tanıyorsun?', { zevk, gecmis: [{ parfumId: tamDao.id, date: '2026-11-26' }] });
    expect(sa('Beni ne kadar tanıyorsun?', katalog).tur).toBe('ben');
    expect(ben.metin).toMatch(/Tam Dao/);
  });
});

describe('danışman: dolap bitince katalog', () => {
  it('"başka" denince dolaptaki her şey gösterildiyse katalogdan yeni öneri verir', () => {
    const p0 = prefs({});
    const dolap = katalog.slice(0, 2);
    const ctx = { katalog, dolap, prefs: p0, ph: getEffectivePH(p0) };
    const ilk = danismanCevabi(soruyuAyristir('Bu akşam buluşmam var, dolabımdan ne sıkayım?', katalog), ctx);
    const ikinci = danismanCevabi(soruyuAyristir('Başka', katalog), { ...ctx, onceki: ilk.durum });
    expect(ikinci.metin).toMatch(/katalogdan/);
    ikinci.oneriler.forEach(o => expect(dolap.some(d => d.id === o.parfum.id)).toBe(false));
  });
});

describe('kısa onboarding + profil tamamlama', () => {
  const { onboardingSorulari, profilDoluluk } = require('../constants/questions');
  it('kısa akış temel soruları sorar (mevsim hariç)', () => {
    const ids = onboardingSorulari(prefs(), 'kisa').map((q: any) => q.id);
    expect(ids).toEqual(['cilt', 'isi', 'hassasiyet', 'butce', 'aura', 'aileler', 'kacin', 'cinsiyet']);
  });
  it('tamamlama temel ve cevaplanmış soruları sormaz', () => {
    const ids = onboardingSorulari(prefs({ terlemeOrani: 'cok' }), 'tamamla').map((q: any) => q.id);
    expect(ids).not.toContain('terleme');
    expect(ids).not.toContain('cilt');
    expect(ids).toContain('gozlenen_kalicilik');
  });
  it('atlanan soru doluluğa sayılır ve tekrar sorulmaz', () => {
    const once = profilDoluluk(prefs());
    const sonra = profilDoluluk(prefs({ atlananSorular: ['gumus'] }));
    expect(sonra.yuzde).toBeGreaterThan(once.yuzde);
    expect(onboardingSorulari(prefs({ atlananSorular: ['gumus'] }), 'tamamla').map((q: any) => q.id)).not.toContain('gumus');
  });
});

describe('arama bağlamı: mevsim otomatik, durum tek dokunuşla', () => {
  const { etkinTercihler, baglamAktif } = require('../engine');
  const { onboardingSorulari } = require('../constants/questions');
  it('mevsim onboarding\'de sorulmaz', () => {
    expect(onboardingSorulari(prefs(), 'tam').map((q: any) => q.id)).not.toContain('mevsim');
  });
  it('mevsim seçilmediyse tarihten gelir (eski kayıtlı cevap yok sayılır)', () => {
    expect(etkinTercihler(prefs({ mevsim: 'Kış' }), {}, new Date(2026, 6, 10)).mevsim).toBe('Yaz');
    expect(etkinTercihler(prefs(), {}, new Date(2026, 11, 20)).mevsim).toBe('Kış');
  });
  it('bağlam profili ezer ama profili değiştirmez', () => {
    const p = prefs({ kullanimAmaci: ['is'], ortam: 'kapali' });
    const e = etkinTercihler(p, { kullanimAmaci: ['aksam'], mevsim: 'Yaz' });
    expect(e.kullanimAmaci).toEqual(['aksam']);
    expect(e.ortam).toBe('kapali');
    expect(e.mevsim).toBe('Yaz');
    expect(p.kullanimAmaci).toEqual(['is']);
    expect(baglamAktif({})).toBe(false);
    expect(baglamAktif({ ortam: 'acik' })).toBe(true);
  });
  it('mevsim bağlamı öneri sırasını değiştirir', () => {
    const yaz = getRecommendationsPure(katalog, etkinTercihler(prefs(), { mevsim: 'Yaz' }), undefined, 10).map((r: any) => r.parfum.id);
    const kis = getRecommendationsPure(katalog, etkinTercihler(prefs(), { mevsim: 'Kış' }), undefined, 10).map((r: any) => r.parfum.id);
    expect(yaz).not.toEqual(kis);
  });
});

describe('akşam değerlendirmesi ücretsizdir (ten öğrenmesi kilitlenmez)', () => {
  const { TOOLS, onerilenAraclar } = require('../constants/tools');
  const limitler = require('../constants/premiumLimits');
  const { kisiselModel } = require('../engine');

  it('Koku Günlüğü aracı paywall tetiklemez', () => {
    expect(TOOLS.find((t: any) => t.id === 'diary').premium).toBe(false);
    const aksam = onerilenAraclar({ dolapDolu: true, bugunKayitVar: true, saat: 19, ayinGunu: 10, ayGunSayisi: 30 });
    expect(aksam.find((t: any) => t.id === 'diary')?.premium).toBe(false);
  });

  it('akşam kaydı için ücretsiz sayı sınırı tanımlı değildir', () => {
    expect(Object.keys(limitler)).not.toContain('FREE_JOURNAL_COUNT');
    expect(Object.keys(limitler).filter(k => /JOURNAL|PERFORMANCE/.test(k))).toHaveLength(0);
  });

  it('ten kalibrasyonu yalnızca akşam kayıtlarından doğar', () => {
    const odunsu = katalog.filter(p => p.tip === 'Odunsu').slice(0, 3);
    const girdi = (degerlendirmeler: any[]) => ({
      bugun: '2026-11-27', katalog, prefs: prefs({}), ph: 5.0, dolap: odunsu.map(p => p.id),
      favoriler: odunsu.map(p => p.id), gunluk: odunsu.map((p, i) => ({ parfumId: p.id, date: `2026-11-${20 + i}` })),
      degerlendirmeler, gecilenler: [], reddedilen: [],
    });
    // Dolap, favori ve günlük kayıtları varken bile ten kalibrasyonu boştur
    expect(Object.keys(kisiselModel(girdi([])).kalicilik)).toHaveLength(0);
    const ile = kisiselModel(girdi(odunsu.map((p, i) => ({
      id: `l${i}`, parfumId: p.id, date: '2026-11-20', longevity: 5, compliment: false, personalRating: 6, createdAt: '2026-11-20',
    }))));
    expect(Object.keys(ile.kalicilik)).toContain('Odunsu');
  });
});

// ───────────── Teninde Lab ─────────────
describe('Teninde Lab: kişisel kalıcılık', () => {
  const {
    kisiselKalicilikSaati, kalicilikAltSinirMi, kalicilikSaati, saatiKalicilik,
    labOzeti, labKalibrasyonaUygun, labFisKarsilastirmasi, kalanKontroller,
  } = require('../engine/lab');

  const test = (gozlemler: any[], over: any = {}) => ({
    id: 't1', parfumId: katalog[0].id, baslangic: '2026-11-27T09:00:00.000Z',
    fisSayisi: 3, uygulamaYerleri: ['boyun'], ortam: 'kapali', gozlemler, bitti: true, ...over,
  });

  it('saat ↔ 1–5 ölçeği dönüşümü sabit ve tersine çevrilebilir', () => {
    expect(kalicilikSaati(1)).toBe(1.5);
    expect(kalicilikSaati(3)).toBe(5);
    expect(kalicilikSaati(5)).toBe(9.5);
    expect(kalicilikSaati(3.5)).toBe(6);
    [1, 2, 3, 4, 5].forEach(p => expect(saatiKalicilik(kalicilikSaati(p))).toBeCloseTo(p, 5));
    // Ölçek dışı değerler kenarlara sıkışır
    expect(kalicilikSaati(0)).toBe(1.5);
    expect(saatiKalicilik(99)).toBe(5);
  });

  it('son "var" ile ilk 0 arasını interpolasyonla tahmin eder', () => {
    // 6. saatte seviye 2, 9. saatte 0 → 6 + 3 * (2−0.5)/2 = 8.25
    expect(kisiselKalicilikSaati(test([{ saat: 1, seviye: 4 }, { saat: 3, seviye: 3 }, { saat: 6, seviye: 2 }, { saat: 9, seviye: 0 }]))).toBeCloseTo(8.3, 1);
    // Son seviye zayıfsa (1) koku aralığın ortasında bitmiş sayılır: 6 + 3 * 0.5 = 7.5
    expect(kisiselKalicilikSaati(test([{ saat: 6, seviye: 1 }, { saat: 9, seviye: 0 }]))).toBeCloseTo(7.5, 1);
    // Son seviye güçlüyse (4) bitiş aralığın sonuna yakındır: 6 + 3 * 0.875 = 8.625
    expect(kisiselKalicilikSaati(test([{ saat: 6, seviye: 4 }, { saat: 9, seviye: 0 }]))).toBeCloseTo(8.6, 1);
  });

  it('bitiş gözlemi yoksa sonuç alt sınırdır, gözlem yoksa null', () => {
    const t = test([{ saat: 1, seviye: 4 }, { saat: 9, seviye: 2 }]);
    expect(kisiselKalicilikSaati(t)).toBe(9);
    expect(kalicilikAltSinirMi(t)).toBe(true);
    expect(kalicilikAltSinirMi(test([{ saat: 6, seviye: 1 }, { saat: 9, seviye: 0 }]))).toBe(false);
    expect(kisiselKalicilikSaati(test([]))).toBeNull();
    // Hiç hissedilmemiş: ilk kontrolden önce bitmiş sayılır
    expect(kisiselKalicilikSaati(test([{ saat: 1, seviye: 0 }]))).toBe(0.5);
  });

  it('koku körlüğü: "başkası fark etti" seviye 0 olsa bile kalıcılık sayılır', () => {
    const koku_korlugu = test([{ saat: 3, seviye: 2 }, { saat: 6, seviye: 0, baskasiFarkEtti: true }, { saat: 9, seviye: 0 }]);
    const duz = test([{ saat: 3, seviye: 2 }, { saat: 6, seviye: 0 }, { saat: 9, seviye: 0 }]);
    // Düz kayıtta koku 6. saatten önce bitmiş sayılır; "fark edildi" işaretiyle 6. saatten sonraya taşınır
    expect(kisiselKalicilikSaati(duz)).toBeLessThan(6);
    expect(kisiselKalicilikSaati(koku_korlugu)).toBeGreaterThan(6);
  });

  it('yalnızca kıyafete sıkılan test ten kalibrasyonuna girmez', () => {
    const gozlemler = [{ saat: 6, seviye: 2 }, { saat: 9, seviye: 0 }];
    expect(labKalibrasyonaUygun(test(gozlemler))).toBe(true);
    expect(labKalibrasyonaUygun(test(gozlemler, { uygulamaYerleri: ['kiyafet'] }))).toBe(false);
    expect(labKalibrasyonaUygun(test(gozlemler, { uygulamaYerleri: ['kiyafet', 'boyun'] }))).toBe(true);
    expect(labKalibrasyonaUygun(test(gozlemler, { bitti: false }))).toBe(false);
    expect(labKalibrasyonaUygun(test([{ saat: 6, seviye: 2 }]))).toBe(false);
  });

  it('labOzeti: kişisel saat, motorun beklediği saat ve fark', () => {
    const p = katalog[0];
    const o = labOzeti([test([{ saat: 6, seviye: 2 }, { saat: 9, seviye: 0 }])], katalog, prefs(), 5.0);
    expect(o).toHaveLength(1);
    expect(o[0].parfumId).toBe(p.id);
    expect(o[0].testSayisi).toBe(1);
    expect(o[0].beklenenSaat).toBe(kalicilikSaati(beklenenKalicilik(p, prefs(), 5.0)));
    expect(o[0].fark).toBeCloseTo(o[0].kisiselSaat - o[0].beklenenSaat, 1);
  });

  it('aynı parfümün farklı fıs sayısıyla sonuçları ayrı satırlar olur', () => {
    const az = test([{ saat: 3, seviye: 1 }, { saat: 6, seviye: 0 }], { id: 'a', fisSayisi: 2 });
    const cok = test([{ saat: 6, seviye: 3 }, { saat: 9, seviye: 0 }], { id: 'b', fisSayisi: 6 });
    const satirlar = labFisKarsilastirmasi([az, cok], katalog[0].id);
    expect(satirlar.map((s: any) => s.fisSayisi)).toEqual([2, 6]);
    expect(satirlar[1].kisiselSaat).toBeGreaterThan(satirlar[0].kisiselSaat);
  });

  it('cevaplanan kontrol saatleri sıradan düşer', () => {
    expect(kalanKontroller(test([]))).toEqual([1, 3, 6, 9]);
    expect(kalanKontroller(test([{ saat: 1, seviye: 3 }, { saat: 3.5, seviye: 2 }]))).toEqual([6, 9]);
  });
});

describe('Lab → öğrenen motor (ten kalibrasyonu)', () => {
  const { kisiselModel: model, ogrenmeDuzeltmesi: duzeltme, LAB_AGIRLIK, OGRENME_MAX: MAX } = require('../engine/learning');
  const odunsu = katalog.filter(p => p.tip === 'Odunsu');
  const temel = prefs({});
  const girdi = (over: any = {}) => ({
    bugun: '2026-11-27', katalog, prefs: temel, ph: 5.0, dolap: [], favoriler: [], gunluk: [],
    degerlendirmeler: [], gecilenler: [], labTestleri: [], reddedilen: [], ...over,
  });
  // Uzun kalan test: 9. saatte hâlâ belirgin → beklenenin üstünde
  const uzunTest = (p: any, id: string) => ({
    id, parfumId: p.id, baslangic: '2026-11-20T09:00:00.000Z', fisSayisi: 3,
    uygulamaYerleri: ['boyun'], ortam: 'kapali', bitti: true,
    gozlemler: [{ saat: 1, seviye: 4 }, { saat: 3, seviye: 4 }, { saat: 6, seviye: 3 }, { saat: 9, seviye: 3 }],
  });

  it('tek Lab testi kalibrasyonu başlatır (akşam kaydı kadar ağırlık değil)', () => {
    // Tek akşam kaydı KALIBRASYON_MIN'i geçmez; tek Lab testi LAB_AGIRLIK sayesinde geçer
    const aksam = model(girdi({ degerlendirmeler: [{ id: 'l1', parfumId: odunsu[0].id, date: '2026-11-20', longevity: 5, compliment: false, personalRating: 6, createdAt: '2026-11-20' }] }));
    expect(aksam.kalicilik.Odunsu).toBeUndefined();
    const lab = model(girdi({ labTestleri: [uzunTest(odunsu[0], 'x1')] }));
    expect(LAB_AGIRLIK).toBe(2);
    expect(lab.kalicilik.Odunsu).toBeDefined();
    expect(lab.kalicilik.Odunsu.sapma).toBeGreaterThan(0);
    // Gösterimde gerçek kayıt sayısı (1 test) görünür, ağırlık değil
    expect(lab.kalicilik.Odunsu.kayit).toBe(1);
    expect(lab.kalicilik.Odunsu.lab).toBe(1);
  });

  it('Lab testi aynı gözlemi veren akşam kaydından daha güçlü etki eder', () => {
    const saat = require('../engine/lab').kisiselKalicilikSaati(uzunTest(odunsu[0], 'x1'));
    const puan = require('../engine/lab').saatiKalicilik(saat);
    const aksamKayit = (id: string, p: any) => ({ id, parfumId: p.id, date: '2026-11-20', longevity: puan, compliment: false, personalRating: 6, createdAt: '2026-11-20' });
    // Aynı sapmayı veren 2 akşam kaydı ile 1 Lab testi: Lab tek başına aynı güce ulaşır
    const ikiAksam = model(girdi({ degerlendirmeler: [aksamKayit('a', odunsu[0]), aksamKayit('b', odunsu[1])] }));
    const birLab = model(girdi({ labTestleri: [uzunTest(odunsu[0], 'x1')] }));
    expect(birLab.kalicilik.Odunsu.sapma).toBeCloseTo(ikiAksam.kalicilik.Odunsu.sapma, 1);
  });

  it('Lab ne kadar çok olursa olsun ten payı ±5 ve toplam ±OGRENME_MAX sınırını aşmaz', () => {
    const testler = odunsu.slice(0, 8).map((p, i) => uzunTest(p, `x${i}`));
    const m = model(girdi({ labTestleri: testler }));
    const e = duzeltme(odunsu[9], m);
    expect(Math.abs(e.delta)).toBeLessThanOrEqual(MAX);
    // Yalnızca Lab varken zevk/bağlam payı yok; delta tamamen ten payıdır
    expect(e.delta).toBeLessThanOrEqual(5);
    expect(e.delta).toBeGreaterThan(0);
    expect(e.ten).toBe(true);
  });

  it('yalnızca kıyafete sıkılan test kalibrasyona girmez', () => {
    const kiyafet = { ...uzunTest(odunsu[0], 'k1'), uygulamaYerleri: ['kiyafet'] };
    expect(model(girdi({ labTestleri: [kiyafet] })).kalicilik.Odunsu).toBeUndefined();
  });
});

describe('Lab bildirimleri plandan ayrıdır', () => {
  const { labBildirimPlani, labBildirimId, bildirimPlani: plan } = require('../services/notificationPlan');
  const ayar = { enabled: true, sabah: true, aksam: true, seri: true, haftalik: true, aylik: true, azalan: true, lab: true, weatherSuggestions: true, specialDayReminders: true, dailyMoodCheck: false, discoveryTips: true, reminderTime: '09:00' };
  const acikTest = (baslangic: string, gozlemler: any[] = []) => ({
    id: 'tA', parfumId: katalog[0].id, baslangic, fisSayisi: 3,
    uygulamaYerleri: ['boyun'], ortam: 'kapali', gozlemler, bitti: false,
  });

  it('kimlikler "lab_" ile başlar, "teninde_" ile başlamaz (plan yenilenince silinmesin)', () => {
    const simdi = new Date(2026, 10, 27, 10, 0);
    const out = labBildirimPlani({ simdi, testler: [acikTest(new Date(2026, 10, 27, 9, 30).toISOString())], katalog, ayar });
    expect(out.length).toBeGreaterThan(0);
    out.forEach((b: any) => {
      expect(b.id.startsWith('lab_')).toBe(true);
      expect(b.id.startsWith('teninde_')).toBe(false);
      expect(b.url).toBe('/lab?test=tA');
    });
    expect(out[0].id).toBe(labBildirimId('tA', 1)); // 09:30 sıkış, saat 10:00 → ilk kontrol 10:30
    // Günlük plan Lab bildirimi üretmez
    const gunluk = plan({ simdi, ayar, prefs: prefs(), ph: 5, dolap: [], katalog, gecmis: [], seri: 0 });
    expect(gunluk.some((b: any) => b.tur === 'lab')).toBe(false);
  });

  it('cevaplanmış kontrol tekrar sorulmaz, geçmiş kontrol planlanmaz', () => {
    const simdi = new Date(2026, 10, 27, 13, 0); // sıkıştan 4 saat sonra
    const out = labBildirimPlani({ simdi, testler: [acikTest(new Date(2026, 10, 27, 9, 0).toISOString(), [{ saat: 6, seviye: 2 }])], katalog, ayar });
    expect(out.map((b: any) => b.baslik.includes('9. saat'))).toEqual([true]); // 1 ve 3 geçti, 6 cevaplandı
  });

  it('sessiz saate (22–08) düşen kontroller atlanır; ilki sabah 08:00e kaydırılır', () => {
    // 20:00 sıkış → 21:00 normal, 23:00 / 02:00 / 05:00 sessiz
    const simdi = new Date(2026, 10, 27, 19, 59);
    const out = labBildirimPlani({ simdi, testler: [acikTest(new Date(2026, 10, 27, 20, 0).toISOString())], katalog, ayar });
    expect(out).toHaveLength(2);
    expect(out[0].tarih.getHours()).toBe(21);
    expect(out[1].tarih.getHours()).toBe(8);
    expect(out[1].tarih.getDate()).toBe(28);
  });

  it('bildirim ayarı kapalıysa Lab kontrolü planlanmaz', () => {
    const simdi = new Date(2026, 10, 27, 10, 0);
    const test = [acikTest(new Date(2026, 10, 27, 9, 30).toISOString())];
    expect(labBildirimPlani({ simdi, testler: test, katalog, ayar: { ...ayar, lab: false } })).toHaveLength(0);
    expect(labBildirimPlani({ simdi, testler: test, katalog, ayar: { ...ayar, enabled: false } })).toHaveLength(0);
  });
});

// ---------------- Başlangıç rehberi (services/guidePlan) ----------------
import { BOS_REHBER, kisisellikYuzdesi, rehberAdimlari, RehberGirdisi, rehberGorunur } from '../services/guidePlan';

describe('başlangıç rehberi', () => {
  const temel: RehberGirdisi = {
    rehber: { ...BOS_REHBER, yol: 'var', baslangic: '2026-11-28' },
    bugun: '2026-11-28', saat: 10,
    dolapSayisi: 0, kayitSayisi: 0, bugunKayitVar: false, aksamKayitSayisi: 0, labSayisi: 0,
    denenecekSayisi: 0, denenmisSayisi: 0,
  };
  const durum = (g: RehberGirdisi) => Object.fromEntries(rehberAdimlari(g).map(a => [a.id, a.durum]));

  it('yol seçilmemişse tek adım "Parfümünüz var mı?" sorusudur', () => {
    const a = rehberAdimlari({ ...temel, rehber: { ...BOS_REHBER } });
    expect(a.map(x => x.id)).toEqual(['yol']);
  });

  it('iki yol farklı adımlar gösterir', () => {
    expect(rehberAdimlari(temel).map(a => a.id)).toEqual(['dolap', 'kayit', 'lab', 'aksam']);
    expect(rehberAdimlari({ ...temel, rehber: { ...temel.rehber, yol: 'yok' } }).map(a => a.id)).toEqual(['denenecek', 'magaza', 'benzer', 'danisman']);
  });

  it('zamana bağlı adımlar yapılamayacakken kilitlidir, sırayı tutmaz', () => {
    expect(durum(temel)).toEqual({ dolap: 'sirada', kayit: 'bekliyor', lab: 'kilitli', aksam: 'kilitli' });
    // Kayıt yapıldı, saat 10: Lab açılır, akşam hâlâ kilitli
    const sabah = { ...temel, dolapSayisi: 3, kayitSayisi: 1, bugunKayitVar: true };
    expect(durum(sabah)).toEqual({ dolap: 'tamam', kayit: 'tamam', lab: 'sirada', aksam: 'kilitli' });
    // Akşam 18: değerlendirme açılır
    expect(durum({ ...sabah, saat: 18, labSayisi: 1 })).toEqual({ dolap: 'tamam', kayit: 'tamam', lab: 'tamam', aksam: 'sirada' });
  });

  it('"Sonra" adımı yalnızca o gün için erteler, sıra bir sonrakine geçer', () => {
    const g = { ...temel, rehber: { ...temel.rehber, ertelenen: { dolap: '2026-11-28' } } };
    expect(durum(g)).toMatchObject({ dolap: 'ertelendi', kayit: 'sirada' });
    expect(durum({ ...g, bugun: '2026-11-29' })).toMatchObject({ dolap: 'sirada' });
  });

  it('kart gizlenince, 14 gün dolunca ya da adımlar bitince kaybolur', () => {
    const adim = rehberAdimlari(temel);
    expect(rehberGorunur(temel.rehber, adim, '2026-11-28')).toBe(true);
    expect(rehberGorunur({ ...temel.rehber, gizli: true }, adim, '2026-11-28')).toBe(false);
    expect(rehberGorunur(temel.rehber, adim, '2026-12-12')).toBe(false);
    const bitti = rehberAdimlari({ ...temel, saat: 18, dolapSayisi: 3, kayitSayisi: 1, bugunKayitVar: true, labSayisi: 1, aksamKayitSayisi: 1 });
    expect(rehberGorunur(temel.rehber, bitti, '2026-11-28')).toBe(false);
  });

  it('kişisellik yüzdesi profil ve öğrenme güveniyle artar, 0–100 arasında kalır', () => {
    expect(kisisellikYuzdesi(100, 0)).toBe(50);
    expect(kisisellikYuzdesi(100, 0.5)).toBe(75);
    expect(kisisellikYuzdesi(150, 2)).toBe(100);
    expect(kisisellikYuzdesi(80, 0.2)).toBeGreaterThan(kisisellikYuzdesi(80, 0.1));
  });
});

// ---------------- Kişisel parfümler (engine/custom-perfume) ----------------
import { BOS_OZEL_DEPO, girdiHatasi, katalogEslesmeleri, notaListesi, ozelParfumler, ozelParfumOlustur, yeniOzelKimlik } from '../engine/custom-perfume';
import { getRecommendationsPure as onerilerSaf, skorlaParfum as skorSaf, benzerlik as benzerlikSaf, getEffectivePH as phSaf } from '../engine';

describe('kişisel parfümler', () => {
  const temelGirdi = { isim: 'Ev Yapımı', marka: 'Atölye X', tip: 'Odunsu' as const };

  it('kimlik u önekli, katalogla çakışmaz ve silinen numara yeniden kullanılmaz', () => {
    const a = yeniOzelKimlik(BOS_OZEL_DEPO);
    expect(a.id).toBe('u001');
    const depo = { sayac: 3, kayitlar: [{ id: 'u001', girdi: temelGirdi, olusturma: '', guncelleme: '' }] }; // u002, u003 silinmiş
    expect(yeniOzelKimlik(depo).id).toBe('u004');
    expect(katalog.some(p => p.id.startsWith('u'))).toBe(false);
  });

  it('girdi doğrulaması: ad, marka ve aile zorunlu; bağlantı https olmalı', () => {
    expect(girdiHatasi({ marka: 'X', tip: 'Odunsu' })).toMatch(/adını/);
    expect(girdiHatasi({ isim: 'A', tip: 'Odunsu' })).toMatch(/Markasını/);
    expect(girdiHatasi({ isim: 'A', marka: 'B' })).toMatch(/aile/);
    expect(girdiHatasi({ ...temelGirdi, kaynakUrl: 'http://ornek.com/x' })).toMatch(/https/);
    expect(girdiHatasi(temelGirdi)).toBeNull();
  });

  it('notalar temizlenir: küçük harf, yinelenen yok, en fazla 15', () => {
    expect(notaListesi(' Bergamot, bergamot ,  VANİLYA;;sedir')).toEqual(['bergamot', 'vanilya', 'sedir']);
    expect(notaListesi(Array.from({ length: 30 }, (_, i) => `n${i}`))).toHaveLength(15);
  });

  it('türetilmiş alanlar katalogla aynı kurallarla dolar; ozel ve doğrulanmamış', () => {
    const p = ozelParfumOlustur('u001', { ...temelGirdi, tip: 'Oryantal', konsantrasyon: 'eau_de_parfum', notalar: { ust: ['bergamot'], alt: ['vanilya'] } });
    expect(p.ozel).toBe(true);
    expect(p.dogrulandi).toBe(false);
    expect(p.mevsim).toEqual(['Sonbahar', 'Kış']);
    expect(p.kullanimAmaci).toContain('aksam');
    expect(p.kalicilik).toBe('uzun');
    expect(p.phUyumu.idealPH).toBeGreaterThan(4);
    const hafif = ozelParfumOlustur('u002', { ...temelGirdi, tip: 'Oryantal', konsantrasyon: 'eau_de_cologne' });
    expect(hafif.yogunluk).toBe('hafif');
  });

  it('notasız kişisel parfümde puan geçerli ve aşırı değil', () => {
    const p0 = prefs({ kokuTipleri: ['Odunsu'] });
    const ph = phSaf(p0);
    const notasiz = ozelParfumOlustur('u001', temelGirdi);
    const s = skorSaf(notasiz, p0, ph);
    expect(Number.isFinite(s.score)).toBe(true);
    expect(s.matchPercentage).toBeGreaterThanOrEqual(0);
    expect(s.matchPercentage).toBeLessThanOrEqual(100);
    // Katalogdaki aynı aileden parfümlerin aralığında kalır (şişmez/çökmez)
    const aile = katalog.filter(k => k.tip === 'Odunsu').map(k => skorSaf(k, p0, ph).matchPercentage);
    expect(s.matchPercentage).toBeLessThanOrEqual(Math.max(...aile) + 5);
    expect(s.matchPercentage).toBeGreaterThanOrEqual(Math.min(...aile) - 15);
  });

  it('kişisel parfüm öneri listesinde dönmez ama benzerlikte kullanılır', () => {
    const ozel = ozelParfumOlustur('u001', { ...temelGirdi, notalar: { alt: ['sedir', 'vetiver'] } });
    const liste = onerilerSaf([...katalog, ozel], prefs({ kokuTipleri: ['Odunsu'] }), undefined, 500);
    expect(liste.some(r => r.parfum.id === 'u001')).toBe(false);
    const odunsu = katalog.find(k => k.tip === 'Odunsu')!;
    expect(benzerlikSaf(ozel, odunsu).skor).toBeGreaterThan(0);
  });

  it('bozuk kayıt atlanır, uygulama çökmez', () => {
    const depo = { sayac: 2, kayitlar: [
      { id: 'u001', girdi: temelGirdi, olusturma: '', guncelleme: '' },
      { id: 'u002', girdi: { isim: '', marka: '', tip: 'Yok' } as any, olusturma: '', guncelleme: '' },
    ] };
    expect(ozelParfumler(depo).map(p => p.id)).toEqual(['u001']);
  });

  it('kataloğa girince eşleşir: konsantrasyon ve harf farkı yok sayılır, belirsizse taşınmaz', () => {
    const sauvage = katalog.find(k => k.isim === 'Sauvage' && k.marka === 'Dior')!;
    const u = ozelParfumOlustur('u001', { isim: 'SAUVAGE Eau de Toilette', marka: 'dior', tip: 'Ferah' });
    expect(katalogEslesmeleri([u], katalog)).toEqual({ u001: sauvage.id });
    const baska = ozelParfumOlustur('u002', { isim: 'Bilinmeyen Koku', marka: 'Dior', tip: 'Ferah' });
    expect(katalogEslesmeleri([baska], katalog)).toEqual({});
  });
});

// ---------------- İnternetten güncellenen katalog (services/catalogPlan) ----------------
import { kimlikleriTasi, surumDogrula, uzakKatalogDogrula } from '../services/catalogPlan';

describe('uzak katalog', () => {
  const ham = parfumData as unknown as { parfumler: Record<string, unknown>[] };
  const gomulu = ham.parfumler.map(p => p.id as string);
  const surum = { sema: 1, surum: 'abcdef0123456789', parfumSayisi: ham.parfumler.length, olusturma: '' };

  it('geçerli dosya kabul edilir', () => {
    expect(uzakKatalogDogrula(ham, surum, gomulu)).toMatchObject({ ok: true });
  });

  it('desteklenmeyen şema, eksik kimlik, bozuk kayıt ya da sayı uyuşmazlığı reddedilir', () => {
    expect(surumDogrula({ ...surum, sema: 2 })).toBeNull();
    const eksik = { parfumler: ham.parfumler.slice(1) };
    expect(uzakKatalogDogrula(eksik, { ...surum, parfumSayisi: eksik.parfumler.length }, gomulu)).toMatchObject({ ok: false });
    const bozuk = { parfumler: ham.parfumler.map((p, i) => (i === 3 ? { ...p, tip: 'Uydurma' } : p)) };
    expect(uzakKatalogDogrula(bozuk, surum, gomulu)).toMatchObject({ ok: false });
    expect(uzakKatalogDogrula(ham, { ...surum, parfumSayisi: 1 }, gomulu)).toMatchObject({ ok: false });
    const ozelli = { parfumler: [...ham.parfumler, { ...ham.parfumler[0], id: 'p999', ozel: true }] };
    expect(uzakKatalogDogrula(ozelli, { ...surum, parfumSayisi: ozelli.parfumler.length }, gomulu)).toMatchObject({ ok: false });
  });

  it('yayımlanan dosya (docs/katalog/v1) gömülü katalogla aynı ve geçerli — build_parfumler.py çalıştırılmış', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const yayin = require('../docs/katalog/v1/parfumler.json');
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const yayinSurum = surumDogrula(require('../docs/katalog/v1/surum.json'));
    expect(yayinSurum).not.toBeNull();
    expect(yayinSurum!.surum).toBe((parfumData as { katalogSurumu?: string }).katalogSurumu);
    expect(yayin.parfumler).toEqual(ham.parfumler);
    expect(uzakKatalogDogrula(yayin, yayinSurum!, gomulu)).toMatchObject({ ok: true });
  });

  it('yeni parfüm eklenmiş dosya kabul edilir', () => {
    const yeni = { parfumler: [...ham.parfumler, { ...ham.parfumler[0], id: 'p999', isim: 'Yeni' }] };
    const r = uzakKatalogDogrula(yeni, { ...surum, parfumSayisi: yeni.parfumler.length }, gomulu);
    expect(r.ok && r.parfumler).toHaveLength(ham.parfumler.length + 1);
  });

  it('kimlik taşıma: tüm veri yapılarında, yineleme olmadan, başka dizilere dokunmadan', () => {
    const veri = {
      favoriler: ['p001', 'u001', 'p196'],
      dolap: [{ id: 'w1', parfumId: 'u001', kalanYuzde: 80 }],
      gunluk: [{ parfumId: 'u001', date: '2026-11-28' }, { parfumId: 'p002', date: '2026-11-28' }],
      tarihler: ['2026-11-28', '2026-11-28'],
      harita: { u001: 3, p005: 1 },
      notMetni: 'u001 gibi kokuyor',
    };
    const t = kimlikleriTasi(veri, { u001: 'p196' });
    expect(t.favoriler).toEqual(['p001', 'p196']);
    expect(t.dolap[0].parfumId).toBe('p196');
    expect(t.gunluk.map(g => g.parfumId)).toEqual(['p196', 'p002']);
    expect(t.tarihler).toEqual(['2026-11-28', '2026-11-28']);
    expect(t.harita).toEqual({ p196: 3, p005: 1 });
    expect(t.notMetni).toBe('u001 gibi kokuyor');
  });
});

// ---------------- Şişe tasarım kuralları (utils/bottleDesign) ----------------
import { imzaSisesiMi, KAPAKLAR, markaYazisi, SEKIL_LISTESI, SEKILLER, seriAnahtari, siseTasarimi } from '../utils/bottleDesign';

describe('şişe tasarımı', () => {
  const ps = (parfumData as unknown as { parfumler: Parfum[] }).parfumler;
  const bul = (isim: string) => ps.find(p => p.isim === isim)!;
  const ayni = (x: string, y: string) => {
    const a = siseTasarimi(bul(x)); const b = siseTasarimi(bul(y));
    return a.sekil === b.sekil && a.en === b.en && a.kapak === b.kapak && a.malzeme === b.malzeme;
  };

  it('her parfümde tüm alanlar geçerli (negatif indeks / tanımsız yok)', () => {
    for (const p of ps) {
      const t = siseTasarimi(p);
      expect(SEKILLER[t.sekil]).toBeDefined();
      expect(KAPAKLAR).toContain(t.kapak);
      for (const v of [t.malzeme, t.cam, t.etiket, t.halka]) expect(v).toBeTruthy();
      expect(t.en).toBeGreaterThanOrEqual(0.9);
      expect(t.en).toBeLessThanOrEqual(1.06);
    }
  });

  it('aynı seri aynı şişe; konsantrasyon yalnızca sıvıyı ve halkayı değiştirir', () => {
    expect(ayni('Sauvage', 'Sauvage Elixir')).toBe(true);
    expect(ayni('Le Male', 'Le Male Le Parfum')).toBe(true);
    expect(ayni('Acqua di Giò', 'Acqua di Giò Profumo')).toBe(true);
    expect(ayni('Good Girl', 'Very Good Girl')).toBe(true);
    expect(seriAnahtari("J'adore", 'Dior')).toBe('jadore');
    expect(seriAnahtari('Invictus', 'Paco Rabanne')).toBe('invictus');
    expect(seriAnahtari('Dior Homme Intense', 'Dior')).toBe(seriAnahtari('Dior Homme', 'Dior'));
  });

  it('niş evler tek imza şişe; marka tasarım dilini paylaşır', () => {
    const marly = ps.filter(p => p.marka === 'Parfums de Marly');
    expect(imzaSisesiMi(marly[0])).toBe(true);
    expect(new Set(marly.map(p => siseTasarimi(p).sekil)).size).toBe(1);
    const dior = ps.filter(p => p.marka === 'Dior').map(p => siseTasarimi(p));
    expect(new Set(dior.map(t => t.kapak)).size).toBe(1);
    expect(new Set(dior.map(t => t.sekil)).size).toBeGreaterThan(1);
  });

  it('katalog çeşitli: 14 şeklin hepsi kullanılır, markalar farklı görünür', () => {
    expect(new Set(ps.map(p => siseTasarimi(p).sekil)).size).toBe(SEKIL_LISTESI.length);
    const markalar = [...new Set(ps.map(p => p.marka))];
    const imzalar = new Set(markalar.map(m => { const t = siseTasarimi(ps.find(p => p.marka === m)!); return `${t.sekil}|${t.kapak}|${t.malzeme}|${t.cam}|${t.etiket}`; }));
    expect(imzalar.size).toBeGreaterThan(markalar.length * 0.9);
  });

  it('marka yazısı: kısa adlar aynen, uzunlar baş harf, Türkçe büyük harf', () => {
    expect(markaYazisi('Dior')).toBe('DIOR');
    expect(markaYazisi('Parfums de Marly')).toBe('MARLY');
    expect(markaYazisi('Yves Saint Laurent')).toBe('YSL');
    expect(markaYazisi('Jo Malone London')).toBe('JO MALONE');
    expect(markaYazisi('Atelier Rebul')).toBe('ATELIER REBUL');
    expect(markaYazisi('Eyüp Sabri Tuncer', true)).toBe('EST');
    expect(markaYazisi('Şirin', true)).toBe('ŞİRİN');
    expect(markaYazisi('')).toBe('');
  });
});
