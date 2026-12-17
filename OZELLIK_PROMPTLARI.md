# Teninde — Eklenecek özellikler için hazır promptlar

Kaynak: `Teninde_Urun_Gelistirme_Raporu.pdf` (28 Kasım 2026) kod tabanıyla karşılaştırıldı.
Her prompt **ayrı bir sohbete** tek başına yapıştırılmak üzere yazıldı; bağlamı kendi içinde taşır.
Önerilen sıra: 1 → 2 → 3 → 4 → 5 → 6 → 7 → 8. Her biri ayrı dal + ayrı PR olsun.

---

## PROMPT 1 — Öğrenmeyi besleyen kayıtları ücretsiz yap (karar + küçük değişiklik)

```
Teninde projesinde çalışıyorsun (React Native / Expo). Önce CLAUDE.md'yi baştan sona oku; özellikle Bölüm 3 "Öğrenen motor" ve Bölüm 9 "Abonelik Sistemi".

SORUN: Öğrenen motorun "ten kalibrasyonu" (engine/learning.ts → kisiselModel, beklenenKalicilik) yalnızca akşam değerlendirmesi kayıtlarından (PerformanceLog) beslenir. Bu kayıt yalnızca Koku Günlüğü'nde (app/diary.tsx) girilebiliyor ve Koku Günlüğü tamamen Premium'a kilitli (constants/tools.ts → diary premium: true; diary.tsx içinde isPremium kontrolü; Bugün ekranındaki "Akşam: teninizde ne kadar kaldı?" bağlantısı requirePremium ile korunuyor; akşam 20:00 bildirimi de /diary'ye götürüyor ve ücretsiz kullanıcı paywall'a çarpıyor). Sonuç: ücretsiz kullanıcıda uygulamanın asıl farkı olan ten öğrenmesi hiç çalışmıyor.

YAPILACAK:
1. Akşam değerlendirmesini (kalıcılık 1–5, iltifat, 1–5 yıldız, not) ÜCRETSİZ yap. Kayıt sayısını sınırlama; öğrenme veriye muhtaç.
2. Koku Günlüğü'nün Premium kalan kısımları: takvim görünümünde geçmiş aylar, "sizde en uzun kalanlar" sıralaması ve ay özeti. Bugünün kaydı + akşam değerlendirmesi herkese açık olsun. Kilit, ekran seviyesinde usePremiumGate() ile yapılır; AppContext'e isPremium sızdırma (CLAUDE.md 9.1).
3. Bugün ekranındaki "Akşam: teninizde ne kadar kaldı?" bağlantısından requirePremium'u kaldır. Akşam bildirimi ücretsiz kullanıcıyı doğrudan değerlendirme kartına götürsün.
4. constants/premiumLimits.ts içindeki kullanılmayan FREE_JOURNAL_COUNT sabitini ya kaldır ya da gerçekten kullan; kullanılmayan limit bırakma. CLAUDE.md 9.2 tablosunu buna göre güncelle.
5. PaywallScreen'deki PREMIUM_BENEFITS listesinde "Koku Günlüğü" geçiyorsa metni "Koku Günlüğü: takvim, ay özeti ve en uzun kalanlar" gibi doğru hale getir.

KURALLAR: Kullanıcıya görünen tüm metinler Türkçe; emoji yok; components/kit bileşenlerini kullan; sabit hex renk/fontSize yazma. Analitik olaylara isim/cevap/parfüm listesi koyma.
BİTTİ SAYILMASI İÇİN: ücretsiz modda (Profil → Geliştirici → "Premium'u test et" KAPALI) akşam değerlendirmesi kaydedilebiliyor ve /learned ekranında kayıt sayısı artıyor; Premium alanlar hâlâ kilitli; npx jest ve npx tsc --noEmit temiz; CLAUDE.md ve OZELLIKLER.md güncel. Simülatörde ücretsiz ve premium modda ayrı ayrı dene.
```

---

## PROMPT 2 — Teninde Lab: canlı kalıcılık testi (en büyük farklılaştırıcı)

```
Teninde projesinde çalışıyorsun (React Native / Expo, local-first, backend yok). Önce CLAUDE.md'yi oku: Bölüm 3.1 (ten profili), 3.2 ve "Öğrenen motor" (engine/learning.ts), 4.3 Servisler (özellikle yerel bildirim sistemi services/notificationPlan.ts + services/notifications.ts).

AMAÇ: "Teninde Lab" — kullanıcı parfümü sıktığında bir test başlatır; uygulama belirli aralıklarla (sıkıştan 1 sa, 3 sa, 6 sa, 9 sa sonra) yerel bildirimle "Şu an kokuyu ne kadar hissediyorsunuz?" diye sorar. Bu gözlemler kişisel kalıcılık eğrisini çıkarır ve öğrenen motorun ten kalibrasyonunu, tek akşam puanından çok daha doğru besler. Uygulamanın asıl vaadi (ten kimyası) anket tahmininden gerçek deneyime evrilir.

KAPSAM:
1. Veri modeli (types/index.ts): LabTesti { id, parfumId, baslangic (ISO), fisSayisi (1–10), uygulamaYerleri ('boyun'|'bilek'|'gogus'|'kiyafet' çoklu), ortam ('kapali'|'acik'|'karisik'), gozlemler: { saat: number; seviye: 0|1|2|3|4 (0=hiç, 4=çok belirgin); baskasiFarkEtti?: boolean }[], bitti: boolean }. services/storage.ts'e LAB anahtarı + loadLab/saveLab ekle; exportBackup/importBackup'a dahil et.
2. Saf motor (yeni engine/lab.ts, index.ts'ten re-export): 
   - kisiselKalicilikSaati(test): gözlemlerden "seviye ≥1 olan son saat" ile "ilk 0" arasını interpolasyonla tahmin eden saat değeri.
   - labOzeti(testler, katalog, prefs, ph): parfüm başına ortalama kişisel saat, motorun beklediği saat (beklenenKalicilik 1–5 ölçeğini saate çeviren tek bir yardımcıyla; dönüşümü sabit ve test edilmiş yap) ve fark.
   - Öğrenen motora bağla: engine/learning.ts → OgrenmeGirdisi'ne labTestleri ekle; ten kalibrasyonu hesabında tamamlanmış Lab testi, tek akşam puanından daha yüksek ağırlıkla (ör. 2 kayıt sayılır) girsin. OGRENME_MAX ±15 ve ten payı ±5 sınırlarını DEĞİŞTİRME.
   - Kokuya alışma (koku körlüğü) uyarısı: kullanıcı kendi kokusunu zamanla daha az fark eder. "Başkası fark etti" işaretli gözlemi seviye 0 olsa bile "kalıcılık devam ediyor" say.
3. Bildirimler: Lab kontrol bildirimleri, her açılışta silinip yeniden kurulan "teninde_" önekli planın İÇİNE KONMAMALI (plan yenilenince silinir). Deneme hatırlatmasındaki gibi ayrı bir önek kullan (ör. "lab_<testId>_<saat>"). Sessiz saat 22–08 içine düşen kontrolü atla ya da 08:00'e kaydır. Bildirime dokununca /lab?test=<id> açılsın; tek dokunuşla 0–4 seviye seçilsin.
4. Ekranlar: 
   - /lab: aktif test kartı (sayaç, sıradaki kontrol, hızlı seviye butonları), tamamlanan testler listesi, parfüm başına "Sizde ~7,5 sa · motor tahmini 6 sa" satırı ve basit kalıcılık eğrisi (react-native-svg ile çizgi).
   - Başlatma: parfüm detayının "⋯" menüsüne ve Bugün'deki "Bugünün kokusu" kartına "Kalıcılık testi başlat" ekle. Başlatırken fıs sayısı, uygulama yerleri, ortam sor (tek ekranlık panel).
   - Araç listesine ekle (constants/tools.ts, grup 'gunluk').
5. Dürüstlük: Ekranda "Telefon kokuyu ölçmez; bu sizin gözlemlerinizdir." notu görünsün. Sonuçları kesin değer gibi değil "yaklaşık" sun.
6. Premium: Testi başlatmak ve sonucu görmek ücretsiz. Premium: eğri karşılaştırma (iki parfüm üst üste) ve "aynı parfümün farklı fıs sayısıyla sonuçları". usePremiumGate ile.
7. Testler (__tests__/engine.test.ts): kisiselKalicilikSaati interpolasyonu, başkası-fark-etti kuralı, Lab'ın kalibrasyona daha fazla ağırlıkla girmesi, ±5 ten sınırının aşılmaması.

KURALLAR: Türkçe metin, emoji yok, components/kit, tema token'ları. Puanlama yapan ekranlar useApp().etkinPrefs ve useApp().zevk kullanır. Tarih anahtarları utils/date.ts → toLocalDateKey. Analitik: yalnızca 'lab_started', 'lab_check' { saat, seviye }, 'lab_finished' { gozlem_sayisi } — parfüm adı/kimliği gönderme.
BİTTİ SAYILMASI İÇİN: simülatörde test başlatılıp bildirim yerine /lab ekranından gözlem girilebiliyor; tamamlanan test /learned'da ten tespiti olarak etkisini gösteriyor; jest + tsc temiz; CLAUDE.md (Mimari'ye engine/lab.ts, Ekran haritasına /lab, Servisler'e lab bildirimleri) ve OZELLIKLER.md güncel.
```

---

## PROMPT 3 — "Bu parfümü almalı mıyım?" satın alma kararı kartı

```
Teninde projesinde çalışıyorsun. Önce CLAUDE.md'yi oku: Bölüm 3.2 (puanlama, kişisel zevk düzeltmesi, öğrenen motor), "Kalıcı profil + arama bağlamı" paragrafı, 4.2 (parfüm detay sayfası düzeni: tek ana eylem, ikinciller "⋯" menüsünde, ayrıntılar açılır-kapanır).

AMAÇ: Parfüm detay sayfasında "Almalı mıyım?" kararı. Yalnızca koku uyumuna değil, kullanıcının dolabına ve bütçesine bakarak dürüst bir tavsiye verir: "Al", "Önce numune dene", "Dolabında çok benzeri var" veya "Bütçeni aşıyor; daha uygun benzeri şu". Hedef: insanların parfüm almadan önce danıştığı uygulama olmak.

KAPSAM:
1. Saf motor (yeni engine/purchase.ts, index.ts'ten re-export): satinAlmaAnalizi(parfum, { katalog, prefs: etkinPrefs, ph, zevk, dolap: Parfum[] }) şunları döndürsün:
   - zevkUyumu (0–100): aile + aura + kişisel zevk + öğrenen motor (skorlaParfum'un alt bileşenlerinden; puanlama mantığını KOPYALAMA, scoring.ts'ten yeniden kullan; gerekirse orada alt puanları dışa açan küçük bir yardımcı ekle).
   - tenUyumu (0–100): ten performansı + pH bileşeni.
   - kullanimUyumu (0–100): mevsim/amaç/ortam/yoğunluk.
   - butceUyumu: parfüm fiyatAraligi ile prefs.butceTercihi karşılaştırması (kademe farkı).
   - dolapBenzerligi: dolaptaki en benzer parfüm + benzerlik (engine/similarity.ts → benzerlik()). ≥0.6 ise "çok benzeri var".
   - koleksiyonKatkisi (0–100): dolabın boş bıraktığı mevsim/aile/gündüz-akşam boşluğunu dolduruyor mu (engine/wardrobe.ts → dolapAnalizi().eksikler ile).
   - tahminGuveni: 'dusuk'|'orta'|'yuksek'. Cevaplanan profil soru sayısı ve öğrenen motordaki kayıt sayısından türet.
   - karar: 'al' | 'numune' | 'benzeri_var' | 'butce' | 'uygun_degil' + tek cümlelik Türkçe gerekçe + varsa alternatif (daha uygun benzer: benzerParfumler(..., { dahaUygun: true })).
   - Karar kuralları sabit ve açıklanabilir olsun (ör. zevk ≥75 ve ten ≥70 ve bütçe uygun ve dolapta benzeri yok → 'al'; uyum yüksek ama tahmin güveni düşük ya da hiç denenmemiş → 'numune').
2. UI (app/parfum/[id].tsx): uyum kartının altına açılır-kapanır "Almalı mıyım?" bölümü. Kapalıyken tek satır karar rozeti, açılınca üç alt uyum çubuğu (zevk/ten/kullanım), bütçe, koleksiyon katkısı, dolaptaki benzeri ve alternatif. Tek yüzde yerine boyutları ve tahmin güvenini göster; yüzdelerin klinik olasılık değil model puanı olduğunu küçük notla söyle. Dolap boşsa koleksiyon/benzer satırlarını gizle, "Dolabınızı ekleyin, analiz keskinleşsin" de.
3. "Numune" kararında mevcut numune araması bağlantısını göster (constants/shopping.ts). Ürün URL'si uydurma, fiyat uydurma.
4. Premium: karar rozeti ve tek cümle ücretsiz; alt boyutlar + koleksiyon katkısı + alternatif Premium (LockedFeatureOverlay). Limitleri constants/premiumLimits.ts'e koy.
5. Testler: her karar dalı için en az bir test; benzeri dolapta olan parfümde 'benzeri_var'; bütçe 2 kademe üstünde 'butce'; boş profilde tahminGuveni 'dusuk'.

KURALLAR: Puanlama için useApp().etkinPrefs ve useApp().zevk kullan, preferences'ı doğrudan verme. Türkçe, emoji yok, kit bileşenleri. "Muadil" kelimesini ASLA kullanma; "benzer" de. Analitik: 'purchase_advice_viewed' { karar } — parfüm adı yok.
BİTTİ SAYILMASI İÇİN: simülatörde dolabı dolu ve boş iki durumda farklı kararlar görülüyor; jest + tsc temiz; CLAUDE.md (Mimari + 4.2 detay sayfası satırı) ve OZELLIKLER.md güncel.
```

---

## PROMPT 4 — Katalogda olmayan parfümü dolaba ekleme

```
Teninde projesinde çalışıyorsun. Önce CLAUDE.md'yi oku: özellikle Bölüm 7'deki katalog kuralları (kimlikler p001… sıralı, data/parfumler.json scripts/build_parfumler.py ile üretilir, "doğrulandı" yalnızca marka sayfası kaynaklıysa) ve 4.3 storage.

SORUN: Katalog 195 parfüm. Kullanıcının kendi parfümü katalogda yoksa dolabına ekleyemiyor, günün kokusu olarak kaydedemiyor; öğrenen motor ve günlük bu kullanıcı için zayıflıyor.

AMAÇ: Kullanıcı kendi parfümünü ekleyebilsin ve bu parfüm uygulamanın her yerinde katalog parfümü gibi çalışsın, ama açıkça "Sizin eklediğiniz" olarak işaretlensin.

KAPSAM:
1. Veri: services/storage.ts'e OZEL_PARFUMLER anahtarı; kayıtlar tam Parfum tipinde, kimlik "u" önekli (u001, u002…) — katalog kimlikleriyle ÇAKIŞAMAZ, katalog dosyasına YAZILMAZ. Alanlar: isim, marka, cinsiyet, tip (12 aileden), ikincilTip (opsiyonel), notalar (üst/orta/alt; opsiyonel), konsantrasyon, yogunluk, mevsim, fiyatAraligi (opsiyonel). dogrulandi: false, ozel: true. Yedeğe dahil et.
2. AppContext: parfumler = katalog + özel parfümler (zenginlestirParfum'dan geçirerek). getParfumById özel kimlikleri de bulsun. Tüm motor (öneri, benzerlik, öğrenme, dolap analizi) ek değişiklik olmadan çalışmalı.
3. Ekleme akışı: PerfumePicker'da ve Koleksiyon → Dolabım "ekle" kutusunda arama sonuç vermezse "Bulamadınız mı? Kendiniz ekleyin" satırı. Form tek ekran, kısa: isim + marka zorunlu, aile zorunlu (çip), notalar isteğe bağlı (virgülle; nota sözlüğündeki notalardan öneri çipleri göster), konsantrasyon ve cinsiyet çipleri. Not yoksa motor nötr davranmalı (puan şişmez/çökmez).
4. Gösterim: özel parfümlerde "Sizin eklediğiniz" etiketi; detay sayfasında "Notalar kullanıcı tarafından girildi" notu ("doğrulandı" asla görünmez); düzenle ve sil seçenekleri "⋯" menüsünde. Silinirse dolap/favori/günlük kayıtları sessizce atlanır (eski katalog davranışı gibi).
5. Öneri listesi: özel parfümler yeni öneri olarak ÖNERİLMESİN (kullanıcı zaten sahip), ama benzerlik ve öğrenmede kullanılsın.
6. Premium: ücretsiz kullanıcı 3 özel parfüm, sınırı constants/premiumLimits.ts'e ekle (FREE_CUSTOM_PERFUME_LIMIT).
7. Testler: özel parfümün getRecommendationsPure'da dönmemesi, notasız özel parfümde puanın NaN/aşırı olmaması, kimlik üretiminin çakışmaması.

KURALLAR: Türkçe, emoji yok, kit bileşenleri. scripts/build_parfumler.py ve data/parfumler.json'a DOKUNMA. Analitik: 'custom_perfume_added' { not_sayisi } — isim/marka gönderme.
BİTTİ SAYILMASI İÇİN: simülatörde katalogda olmayan bir parfüm eklenip dolaba konuyor, günün kokusu yapılıyor, akşam değerlendirmesi giriliyor ve /learned'a yansıyor; jest + tsc temiz; CLAUDE.md (Bölüm 7 katalog maddesine özel parfüm kuralı) ve OZELLIKLER.md güncel.
```

---

## PROMPT 5 — Kaç fıs, nereye? (sıkma asistanı)

```
Teninde projesinde çalışıyorsun. Önce CLAUDE.md'yi oku: Bölüm 3.1 (ten profili: yağlılık, ısı, kalıcılık ve yayılım endeksleri), 3.3 (koku hassasiyeti), "Kalıcı profil + arama bağlamı".

AMAÇ: Her parfüm için kişiye özel "Kaç fıs, nereye?" önerisi: "Ofis için 2 fıs: boyun yanı ve bilek. Teniniz kuru olduğu için kıyafete 1 fıs kalıcılığı uzatır." Küçük ama uygulamanın "beni tanıyor" hissini en çok güçlendiren, açıklanabilir bir özellik.

KAPSAM:
1. Saf motor (yeni engine/spray.ts, index.ts'ten re-export): fisOnerisi(parfum, prefs: etkinPrefs, tenProfili, baglam?: { ortam?, etkinlik? }) → { fis: number (1–6), yerler: ('boyun'|'bilek'|'gogus'|'ense'|'kiyafet'|'sac')[], gerekceler: string[] (en fazla 2, ilki ten kaynaklı) }.
   Kurallar (sabit, test edilmiş tablo halinde yaz):
   - Başlangıç parfümün yoğunluğuna/konsantrasyonuna göre (Eau Fraîche/Cologne 4–5, EdT 3–4, EdP 2–3, Parfum/Extrait 1–2).
   - Kapalı ortam/ofis −1, açık hava +1; "Hassasım" −1, "Çok hassasım" −2 (en az 1).
   - Kuru ten (düşük yağlılık) → kalıcılık için kıyafete 1 fıs önerisi ya da "önce kokusuz nemlendirici" ipucu; sıcak ten → yayılım yüksek, −1.
   - prefs.uygulamaYeri 'sadece_kiyafet' ise yalnızca kıyafet; 'sadece_ten' ise kıyafet önerme.
   - Lab (canlı test) verisi varsa (engine/lab.ts mevcutsa) kişisel kalıcılığı kısa çıkan parfümde +1; yoksa bu adımı atla.
2. UI: parfüm detay sayfasında "Karakter ve performans" açılır bölümünün en üstüne tek satır "Sizin için: 2 fıs · boyun, bilek" + açınca gerekçeler. Bugün ekranında "Bugünün kokusu" kartına küçük tek satır. Basit vücut silüeti çizme; metin + ince ikon yeterli.
3. Ücretsiz.
4. Testler: EdP + ofis + hassas → 1; Cologne + açık hava → ≥4; sadece_kiyafet kuralı; sonuç her zaman 1–6 arası.

KURALLAR: Türkçe, emoji yok, kit bileşenleri, tema token'ları. Bilimsel olmayan iddia yazma; ipuçları genel bakım tavsiyesi düzeyinde kalsın. Analitik gerekmez.
BİTTİ SAYILMASI İÇİN: simülatörde farklı konsantrasyondaki iki parfümde farklı öneri görünüyor ve "Şu an ne arıyorsunuz?" çubuğunda ortam değişince öneri değişiyor; jest + tsc temiz; CLAUDE.md (Mimari'ye engine/spray.ts) ve OZELLIKLER.md güncel.
```

---

## PROMPT 6 — "Koku Yılım": yıllık özet (Wrapped)

```
Teninde projesinde çalışıyorsun. Önce CLAUDE.md'yi oku: /report ekranı (aylık rapor, engine/insights.ts → aylikRapor, kokuHafizasi), components/report/ReportCard.tsx (9:16 hikâye kartı), Koku Kimliği paylaşımı (react-native-view-shot + expo-sharing), bildirim planı (services/notificationPlan.ts).

AMAÇ: Aralık'ta açılan, paylaşılabilir "Koku Yılım" özeti. Kullanıcının bir yıllık kayıtlarından kişisel hikâye çıkarır ve sosyal medyada paylaşılarak ücretsiz büyüme sağlar.

KAPSAM:
1. Saf motor (engine/insights.ts): yillikRapor(yil, kayitlar (günün kokusu geçmişi), loglar (PerformanceLog), katalog, ogrenme?) → toplamGun, farkliParfum, enCokSikilan (ilk 3 + gün sayısı), enUzunKalan (akşam kalıcılık ortalamasına göre, en az 2 kayıt), enCokIltifat, mevsimlereGore en sık (mevsimOf), en sık aile ve yıl içinde değişimi (ilk yarı vs ikinci yarı), en uzun seri, "yılın keşfi" (yıl içinde ilk kez kaydedilen ve en az 3 kez kullanılan), ogrenme varsa en güçlü tespit cümlesi. Kayıt yoksa ya da çok azsa (ör. <10 gün) null döndür; ekran nazik bir boş durum göstersin. Uydurma veri yok.
2. Ekran: /report içinde "Yıl" sekmesi (Ay | Yıl) ya da /report?yil=2026&tur=yil. 5–6 kaydırmalı kart (hikâye gibi): sayılar, en çok sıktığınız, sizde en uzun kalan, mevsimleriniz, yılın keşfi, öğrendiklerimiz. Son kart paylaşılabilir 9:16 görsel (ReportCard'ı genişlet ya da YearCard ekle; marka: Monogram + Wordmark).
3. Görünürlük: 1–31 Aralık ve 1–15 Ocak arasında Bugün ekranında tek satırlık davet kartı ("2026'nın kokusu hazır"); her zaman /report'tan erişilebilir. 15 Aralık 10:00 için bildirim planına tek seferlik "teninde_yillik" bildirimi ekle (yalnızca yeterli kayıt varsa).
4. Premium: özet ve paylaşım kartı ücretsiz (büyüme kanalı); "yılın ayrıntıları" (ay ay dağılım grafiği, tüm parfümlerin listesi) Premium.
5. Testler: boş/az veride null; mevsim gruplaması; en uzun kalan için en az 2 kayıt kuralı; yıl sınırı (31 Aralık 23:59 yerel saat, toLocalDateKey).

KURALLAR: Türkçe, emoji yok, kit bileşenleri, tema token'ları. Tarihleri utils/date.ts ile yerel üret (UTC kullanma). Paylaşım görselinde parfüm şişesi için Bottle (SVG) kullan, fotoğraf/logo kullanma. Analitik: 'year_report_viewed', 'year_report_shared' — içerik gönderme.
BİTTİ SAYILMASI İÇİN: simülatörde örnek verilerle yıllık özet görülüp paylaşım sayfası açılıyor; az veride boş durum çıkıyor; jest + tsc temiz; CLAUDE.md (Ekran haritası /report satırı, bildirim türleri) ve OZELLIKLER.md güncel.
```

---

## PROMPT 7 — Yaşayan Koku DNA'sı

```
Teninde projesinde çalışıyorsun. Önce CLAUDE.md'yi oku: "Öğrenen motor" (engine/learning.ts → KisiselModel: aileEgilim, notaEgilim, tespitler, guven), /learned ekranı, Koku Kimliği kartı (components/results/ScentIdentityCard.tsx), engine/insights.ts → zevkNetligi.

AMAÇ: Kullanıcının koku zevkini zamanla değişen, görsel bir "Koku DNA'sı" olarak göstermek: 12 koku ailesine yatkınlık (0–100), favori notalar, kaçındığı notalar, "henüz denemediğiniz ama sevebileceğiniz notalar" ve güven düzeyi. Kullanıcı kendini tanıdıkça uygulamaya bağlanır ve paylaşır.

KAPSAM:
1. Saf motor (yeni engine/dna.ts, index.ts'ten re-export): kokuDna(prefs, ogrenme, katalog, dolap, favoriler) →
   - aileler: 12 aile için 0–100 yatkınlık. Kaynaklar: onboarding'de seçilen aileler (başlangıç değeri), öğrenen motordaki aileEgilim (asıl ağırlık, güvenle ölçekli), dolap/favori dağılımı. Formülü sabit ve belgelenmiş yaz; kaynak başına katkıyı da döndür (açıklanabilirlik).
   - favoriNotalar (en fazla 5), kacinilanNotalar (kırmızı çizgiler + öğrenilen negatifler), kesfedilecekNotalar: kullanıcının yüksek yatkın olduğu ailelerde sık geçen ama dolabında/kayıtlarında hiç olmayan 3 nota + her biri için katalogdan 1 örnek parfüm.
   - guven: 'dusuk'|'orta'|'yuksek' (KisiselModel.guven ve kayıt sayısı).
   - Zaman içindeki değişim için anlık görüntü: dnaAnlikGoruntu() → { tarih, aileler }. Ayda en fazla bir kez kaydet (services/storage.ts → DNA_GECMIS, son 12).
2. UI: /learned ekranının en üstüne "Koku DNA'nız" kartı: 12 aile için yatay çubuklar (ya da react-native-svg ile radar; okunabilirlik önce) + güven etiketi + "Geçen aydan bu yana: Odunsu ↑ 12". Altında favori/kaçınılan notalar ve "Deneyin" çipleri (dokununca örnek parfümün detayı). Profil → Zevkiniz kartında kısa özet ve /learned'a bağlantı.
3. Paylaşım: ScentIdentityCard'a isteğe bağlı DNA şeridi (ilk 3 aile).
4. Premium: DNA kartı ve ilk 3 aile ücretsiz; geçmiş karşılaştırma ve "keşfedilecek notalar" Premium.
5. Testler: hiç verisi olmayan kullanıcıda yalnızca onboarding ailelerinin yüksek çıkması ve güvenin 'dusuk' olması; kayıt arttıkça öğrenen motorun ağırlığının artması; reddedilen tespitlerin (ogrenme.reddedilen) DNA'yı etkilememesi; değerlerin 0–100 aralığında kalması.

KURALLAR: Türkçe, emoji yok, kit bileşenleri, tema token'ları. engine/learning.ts'in davranışını DEĞİŞTİRME, yalnızca okuyarak kullan. Ekranlarda zevkBaglami'yi yeniden kurma, useApp().zevk / ogrenme kullan.
BİTTİ SAYILMASI İÇİN: simülatörde birkaç Sevdim/Sevmedim ve akşam kaydından sonra DNA çubuklarının değiştiği görülüyor; jest + tsc temiz; CLAUDE.md (Mimari'ye engine/dna.ts, /learned satırı) ve OZELLIKLER.md güncel.
```

---

## PROMPT 8 — Parfüm turnuvası (ikili seçimle zevki öğretme)

```
Teninde projesinde çalışıyorsun. Önce CLAUDE.md'yi oku: "Öğrenen motor" (engine/learning.ts: sinyaller ve ağırlıkları, LEARNING deposu, yarı ömür 60 gün), Bölüm 6 UI tonu (oyunlaştırma yalnızca eğlence modüllerinde), constants/tools.ts.

AMAÇ: Kullanıcıya 8 parfümlük kısa bir "turnuva" sunmak: her turda iki parfümün nota piramidi, ailesi ve kısa karakteri yan yana gelir; kullanıcı "Bu bana daha yakın" der. 7 seçimde kazanan çıkar. Seçimler öğrenen motora hafif bir zevk sinyali olarak gider. Yeni kullanıcıda zevki hızla öğrenmek ve eğlence için.

KAPSAM:
1. Aday seçimi (saf, yeni engine/tournament.ts): turnuvaAdaylari(katalog, prefs: etkinPrefs, zevk, tohum) → 8 parfüm. Kullanıcının kırmızı çizgilerine takılanlar ve cinsiyet filtresi dışındakiler alınmaz; aileler çeşitli olsun (en fazla 2 aynı ana aile); denenmiş (sevilen/sevilmeyen) parfümler alınmaz. Tohumla deterministik (testlenebilir).
2. Öğrenmeye bağlama: engine/learning.ts'e yeni sinyal türü "turnuva": kazanan tura göre küçük pozitif (ör. +0.6), elenen küçük negatif (−0.3), şampiyon +1.2. Bunlar Sevdim/Sevmedim'den (±2.5) belirgin şekilde zayıf olmalı; çünkü kullanıcı kokuyu koklamadı, yalnızca tarifini seçti. OGRENME_MAX ±15 ve zevk payı ±9 sınırlarına DOKUNMA. LEARNING deposuna turnuva kayıtlarını tarihleriyle ekle (yarı ömür uygulanır). Tespit metinlerinde turnuva tek başına "tespit" üretmesin (en az bir gerçek kullanım kaydı gerekir).
3. Ekran /tournament: tur ilerlemesi (ör. "Çeyrek final 2/4"), iki kart yan yana (telefon dar ise alt alta): Bottle, marka, isim, aile, üst-orta-alt notalar, tek cümle karakter; "Bu bana daha yakın" butonu; "İkisi de değil" (iki adayı da hafif negatifle geçer, yerine yenisi gelir). Sonda şampiyon kartı: "Zevkiniz: Odunsu–amber, ferah açılış" + "Numune deneyin" + "Dolabıma ekle" + "Tekrar oyna". Animasyon sade (reanimated ile hafif geçiş).
4. Girişler: constants/tools.ts'e ekle (grup 'kesif'); onboarding sonrası Sonuç ekranında "Zevkinizi 1 dakikada keskinleştirin" küçük bağlantısı.
5. Premium: günde 1 turnuva ücretsiz, sınırsız Premium (FREE_TOURNAMENT_PER_DAY, constants/premiumLimits.ts).
6. Testler: aday seçiminde kırmızı çizgi/cinsiyet filtresi ve çeşitlilik; aynı tohumla aynı adaylar; turnuva sinyalinin Sevdim'den zayıf olması; tek başına tespit üretmemesi.

KURALLAR: Türkçe, emoji yok, kit bileşenleri, tema token'ları. "Muadil" kelimesi yok. Analitik: 'tournament_finished' { tur_sayisi } — parfüm adı yok.
BİTTİ SAYILMASI İÇİN: simülatörde turnuva oynanıp şampiyon çıkıyor, /learned'da öğrenme düzeyi hafifçe artıyor ama yeni "tespit" yalnızca turnuvadan oluşmuyor; jest + tsc temiz; CLAUDE.md (Öğrenen motor sinyal listesi, Mimari, Ekran haritası) ve OZELLIKLER.md güncel.
```

---

## Rapordaki eklenmemesini önerdiklerim (neden)

| Rapor önerisi | Neden şimdi değil |
|---|---|
| Barkod / kameradan tanıma | Katalogda barkod (EAN) verisi yok ve 195 parfümle çoğu tarama "bulunamadı" çıkar. Katalog büyüdükten sonra ele alınmalı. |
| Canlı fiyat karşılaştırma, fiyat geçmişi, indirim alarmı | Gerçek fiyat veren bir veri kaynağı veya sunucu gerekir. Uygulama uydurma veri göstermeme kuralına bağlı. |
| Numune pazarı, dekant takası, numune kutuları | Fiziksel ürün, lojistik ve operasyon işi; yazılım özelliği değil. Mevcut numune araması bağlantısı yeterli. |
| Topluluk, koku ikizleri, yorumlar, soru-cevap, açık koleksiyon, içerik üretici | Hesap sistemi, sunucu ve içerik denetimi gerekir; local-first mimariyle uyumsuz. |
| Satıcı güvenilirliği, koleksiyon piyasa değeri | Güvenilir veri kaynağı yok. |
| Kıyafet kombinine göre öneri | Bilimsel karşılığı zayıf; "parfümör seviyesinde" tonla çelişir. |
| Özel etkinlik planlayıcısı | Bugün ekranındaki etkinlik çipleri ve günün seçimi bunu zaten karşılıyor. |
| Nota bazlı akıllı arama | Keşfet araması nota içinde zaten arıyor ("vanilya sedir" çalışıyor). |
| İlk başta "indirme amacı" sorusu | Onboarding'e soru eklemek yerine mevcut akış korunuyor. |
| Parfüm akademisi | Nota sözlüğü ve Bilim ve yöntem ekranı temeli zaten karşılıyor; öncelik düşük. |
| Bulut senkronizasyonu | Özellik değil, yayın öncesi altyapı işi. Telefon değişince veri kaybolmasın diye ayrıca yapılmalı (iCloud). İstenirse ayrı prompt hazırlanır. |
| Katalog 1.000+ | Prompt değil içerik işi. Doğrulama kuralıyla partiler halinde sürdürülmeli. |
