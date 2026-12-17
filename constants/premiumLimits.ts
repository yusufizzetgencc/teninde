/**
 * Teninde - Ücretsiz Kullanım Limitleri
 * Premium'a kilitlenen özelliklerin ücretsiz sınırları burada tek noktadan yönetilir.
 */

export const FREE_RESULT_COUNT = 1; // Onboarding sonrası ücretsiz gösterilen öneri sayısı
export const FREE_COMPARE_COUNT = 1; // Ücretsiz karşılaştırma hakkı
export const FREE_PARFUM_DETAIL_LIMIT = 15; // Ücretsiz görüntülenebilecek farklı parfüm detayı sayısı
export const FREE_FAVORITE_LIMIT = 5; // Ücretsiz favori parfüm sayısı
export const FREE_CUSTOM_PERFUME_LIMIT = 3; // Ücretsiz eklenebilecek kişisel (katalog dışı) parfüm sayısı; düzenleme sınırsız
export const FREE_COLLECTION_LIMIT = 5; // Ücretsiz oluşturulabilecek koleksiyon sayısı
export const FREE_COLLECTION_PARFUM_LIMIT = 3; // Koleksiyon başına ücretsiz parfüm sayısı
// Akşam değerlendirmesi (PerformanceLog) bilinçli olarak SINIRSIZ ve ücretsizdir:
// öğrenen motorun ten kalibrasyonu (engine/learning.ts) yalnızca bu kayıtlardan beslenir.
export const FREE_SIMILAR_COUNT = 3; // "Benzerini bul" ekranında ücretsiz açık görünen benzer parfüm sayısı
export const FREE_ADVISOR_COUNT = 3; // Koku Danışmanı'na ücretsiz sorulabilecek soru sayısı (ömür boyu)
