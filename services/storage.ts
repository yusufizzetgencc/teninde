/**
 * TENİNDE - Storage Service
 * AsyncStorage ile veri kalıcılığı
 */

import { BOS_OZEL_DEPO, type OzelParfumDeposu } from '@/engine/custom-perfume';
import { kimlikleriTasi } from '@/services/catalogPlan';
import type { KatalogOnerisi } from '@/services/catalogSubmissions';
import type { KatalogOnbellegi } from '@/services/catalogSync';
import { BOS_REHBER, RehberDurumu } from '@/services/guidePlan';
import { toLocalDateKey } from '@/utils/date';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Etkinlik, WardrobeItem, UserPreferences, ScentCalendarEntry, MoodEntry, JournalEntry, LabTesti, NotificationPreferences, SpinResult, SOTDEntry, StreakData, PerformanceLog } from '@/types';

// ============ STORAGE KEYS ============
const STORAGE_KEYS = {
  USER_PREFERENCES: '@teninde_preferences',
  ONBOARDING_STATUS: '@teninde_onboarding',
  FAVORITES: '@teninde_favorites',
  COLLECTIONS: '@teninde_collections',
  RECENTLY_VIEWED: '@teninde_recently_viewed',
  SEARCH_HISTORY: '@teninde_search_history',
  // Yeni özellikler
  SCENT_CALENDAR: '@teninde_scent_calendar',
  MOOD_HISTORY: '@teninde_mood_history',
  JOURNAL_ENTRIES: '@teninde_journal',
  SPIN_HISTORY: '@teninde_spin_history',
  NOTIFICATION_PREFS: '@teninde_notifications',
  SOTD_HISTORY: '@teninde_sotd_history',
  STREAK_DATA: '@teninde_streak_data',
  PERFORMANCE_LOGS: '@teninde_performance_logs',
  // Abonelik
  SUBSCRIPTION_CACHE: '@teninde_subscription_cache',
  COMPARE_COUNT: '@teninde_compare_count',
  FREE_VIEWED_PARFUMS: '@teninde_free_viewed_parfums',
  // Mağaza modu
  TRY_LIST: '@teninde_try_list',
  // Dolabım ve günlük plan
  WARDROBE: '@teninde_wardrobe',
  FRIENDS: '@teninde_friends',
  LEARNING: '@teninde_learning',
  LAB: '@teninde_lab',
  TODAY_PLAN: '@teninde_today_plan',
  // Başlangıç rehberi: yol (parfümü var/yok), ertelenen ve tamamlanan adımlar, görülen sekme ipuçları (services/guidePlan)
  GUIDE: '@teninde_guide',
  // Kişisel parfümler (engine/custom-perfume): { sayac, kayitlar }
  CUSTOM_PERFUMES: '@teninde_custom_perfumes',
  // Kataloğa öneri kuyruğu (services/catalogSubmissions)
  CATALOG_SUBMISSIONS: '@teninde_catalog_submissions',
  // İnternetten indirilen katalog (services/catalogSync) — yedeğe girmez, yeniden indirilebilir
  CATALOG_CACHE: '@teninde_catalog_cache',
  // Koku Danışmanı ücretsiz kullanım sayacı
  ADVISOR_COUNT: '@teninde_advisor_count',
  // Anonim kullanım verisi (analitik) tercihi ve kimliği
  ANALYTICS: '@teninde_analytics',
} as const;

// ============ TYPES ============
export interface Collection {
  id: string;
  name: string;
  icon: string;
  color: string;
  parfumIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface RecentlyViewedItem {
  parfumId: string;
  viewedAt: string;
}

export interface SearchHistoryItem {
  query: string;
  resultCount: number;
  searchedAt: string;
}

// ============ GENERIC HELPERS ============
async function saveData<T>(key: string, data: T): Promise<boolean> {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(data));
      return true;
    } catch (error) {
    console.error(`[Storage] Save error for ${key}:`, error);
      return false;
    }
  }

async function loadData<T>(key: string, defaultValue: T): Promise<T> {
    try {
    const data = await AsyncStorage.getItem(key);
    return data ? JSON.parse(data) : defaultValue;
    } catch (error) {
    console.error(`[Storage] Load error for ${key}:`, error);
    return defaultValue;
  }
}

// ============ USER PREFERENCES ============
export async function saveUserPreferences(preferences: UserPreferences): Promise<boolean> {
  return saveData(STORAGE_KEYS.USER_PREFERENCES, preferences);
}

export async function loadUserPreferences(defaultPrefs: UserPreferences): Promise<UserPreferences> {
  return loadData(STORAGE_KEYS.USER_PREFERENCES, defaultPrefs);
}

// ============ ONBOARDING ============
interface OnboardingData {
  isComplete: boolean;
  currentStep: number;
}

export async function saveOnboardingStatus(isComplete: boolean, currentStep: number): Promise<boolean> {
  return saveData(STORAGE_KEYS.ONBOARDING_STATUS, { isComplete, currentStep });
}

export async function loadOnboardingStatus(): Promise<OnboardingData> {
  return loadData(STORAGE_KEYS.ONBOARDING_STATUS, { isComplete: false, currentStep: 0 });
}

// ============ FAVORITES ============
export async function loadFavorites(): Promise<string[]> {
  return loadData(STORAGE_KEYS.FAVORITES, []);
}

export async function saveFavorites(favoriteIds: string[]): Promise<boolean> {
  return saveData(STORAGE_KEYS.FAVORITES, favoriteIds);
}

export async function addToFavorites(parfumId: string): Promise<string[]> {
  const favorites = await loadFavorites();
  if (!favorites.includes(parfumId)) {
    favorites.unshift(parfumId);
    await saveFavorites(favorites);
    }
    return favorites;
  }

export async function removeFromFavorites(parfumId: string): Promise<string[]> {
  const favorites = await loadFavorites();
  const updated = favorites.filter(id => id !== parfumId);
  await saveFavorites(updated);
  return updated;
}

export async function toggleFavorite(parfumId: string): Promise<{ favorites: string[]; isFavorite: boolean }> {
  const favorites = await loadFavorites();
    const isFavorite = favorites.includes(parfumId);
    
  let updated: string[];
    if (isFavorite) {
    updated = favorites.filter(id => id !== parfumId);
    } else {
    updated = [parfumId, ...favorites];
  }
  
  await saveFavorites(updated);
  return { favorites: updated, isFavorite: !isFavorite };
}

// ============ COLLECTIONS ============
export async function loadCollections(): Promise<Collection[]> {
  return loadData(STORAGE_KEYS.COLLECTIONS, []);
}

export async function saveCollections(collections: Collection[]): Promise<boolean> {
  return saveData(STORAGE_KEYS.COLLECTIONS, collections);
}

export async function createCollection(name: string, icon: string, color: string): Promise<Collection> {
  const collections = await loadCollections();
  const newCollection: Collection = {
    id: `col_${Date.now()}`,
      name,
      icon,
      color,
      parfumIds: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  
    collections.push(newCollection);
  await saveCollections(collections);
    return newCollection;
  }

export async function deleteCollection(collectionId: string): Promise<boolean> {
  const collections = await loadCollections();
  const updated = collections.filter(c => c.id !== collectionId);
  return saveCollections(updated);
}

// ============ RECENTLY VIEWED ============
const MAX_RECENTLY_VIEWED = 20;

export async function loadRecentlyViewed(): Promise<RecentlyViewedItem[]> {
  return loadData(STORAGE_KEYS.RECENTLY_VIEWED, []);
}

export async function saveRecentlyViewed(items: RecentlyViewedItem[]): Promise<boolean> {
  return saveData(STORAGE_KEYS.RECENTLY_VIEWED, items);
}

export async function addToRecentlyViewed(parfumId: string): Promise<RecentlyViewedItem[]> {
  let items = await loadRecentlyViewed();
  
  // Remove if exists
  items = items.filter(item => item.parfumId !== parfumId);
  
  // Add to beginning
  items.unshift({
    parfumId,
    viewedAt: new Date().toISOString(),
  });
  
  // Limit
  if (items.length > MAX_RECENTLY_VIEWED) {
    items = items.slice(0, MAX_RECENTLY_VIEWED);
  }
  
  await saveRecentlyViewed(items);
  return items;
}

export async function clearRecentlyViewed(): Promise<boolean> {
  return saveRecentlyViewed([]);
}

// ============ SEARCH HISTORY ============
const MAX_SEARCH_HISTORY = 15;

export async function loadSearchHistory(): Promise<SearchHistoryItem[]> {
  return loadData(STORAGE_KEYS.SEARCH_HISTORY, []);
}

export async function saveSearchHistory(items: SearchHistoryItem[]): Promise<boolean> {
  return saveData(STORAGE_KEYS.SEARCH_HISTORY, items);
}

export async function addToSearchHistory(query: string, resultCount: number): Promise<SearchHistoryItem[]> {
  let items = await loadSearchHistory();
  
  // Remove duplicate
  items = items.filter(item => item.query.toLowerCase() !== query.toLowerCase());
  
  // Add new
  items.unshift({
    query,
    resultCount,
    searchedAt: new Date().toISOString(),
  });
  
  // Limit
  if (items.length > MAX_SEARCH_HISTORY) {
    items = items.slice(0, MAX_SEARCH_HISTORY);
  }
  
  await saveSearchHistory(items);
  return items;
}

export async function removeFromSearchHistory(query: string): Promise<SearchHistoryItem[]> {
  const items = await loadSearchHistory();
  const updated = items.filter(item => item.query !== query);
  await saveSearchHistory(updated);
  return updated;
}

export async function clearSearchHistory(): Promise<boolean> {
  return saveSearchHistory([]);
}

// ============ LOAD ALL DATA ============
export async function loadAllUserData(defaultPrefs: UserPreferences) {
  const [preferences, onboarding, favorites, collections, recentlyViewed, searchHistory] = await Promise.all([
    loadUserPreferences(defaultPrefs),
    loadOnboardingStatus(),
    loadFavorites(),
    loadCollections(),
    loadRecentlyViewed(),
    loadSearchHistory(),
      ]);

      return {
        preferences,
    isOnboardingComplete: onboarding.isComplete,
    currentStep: onboarding.currentStep,
        favorites,
        collections,
    recentlyViewed,
    searchHistory,
  };
}

// ============ CLEAR ALL DATA ============
export async function clearAllData(): Promise<boolean> {
  try {
    await AsyncStorage.multiRemove(Object.values(STORAGE_KEYS));
    return true;
  } catch (error) {
    console.error('[Storage] Clear all error:', error);
    return false;
  }
}

// ============ 🎯 SCENT CALENDAR ============
export async function loadScentCalendar(): Promise<ScentCalendarEntry[]> {
  return loadData(STORAGE_KEYS.SCENT_CALENDAR, []);
}

export async function saveScentCalendar(entries: ScentCalendarEntry[]): Promise<boolean> {
  return saveData(STORAGE_KEYS.SCENT_CALENDAR, entries);
}

export async function addCalendarEntry(entry: Omit<ScentCalendarEntry, 'id' | 'createdAt'>): Promise<ScentCalendarEntry> {
  const entries = await loadScentCalendar();
  const newEntry: ScentCalendarEntry = {
    ...entry,
    id: `cal_${Date.now()}`,
    createdAt: new Date().toISOString(),
  };
  
  // Aynı gün için varsa güncelle
  const existingIndex = entries.findIndex(e => e.date === entry.date);
  if (existingIndex >= 0) {
    entries[existingIndex] = newEntry;
  } else {
    entries.unshift(newEntry);
  }
  
  await saveScentCalendar(entries);
  return newEntry;
}

export async function getCalendarEntriesForMonth(year: number, month: number): Promise<ScentCalendarEntry[]> {
  const entries = await loadScentCalendar();
  return entries.filter(entry => {
    const entryDate = new Date(entry.date);
    return entryDate.getFullYear() === year && entryDate.getMonth() === month;
  });
}

export async function getLastUsedDate(parfumId: string): Promise<string | null> {
  const entries = await loadScentCalendar();
  const entry = entries.find(e => e.parfumId === parfumId);
  return entry?.date || null;
}

export async function getParfumUsageCount(parfumId: string): Promise<number> {
  const entries = await loadScentCalendar();
  return entries.filter(e => e.parfumId === parfumId).length;
}

// ============ 📊 MOOD TRACKER ============
export async function loadMoodHistory(): Promise<MoodEntry[]> {
  return loadData(STORAGE_KEYS.MOOD_HISTORY, []);
}

export async function saveMoodHistory(entries: MoodEntry[]): Promise<boolean> {
  return saveData(STORAGE_KEYS.MOOD_HISTORY, entries);
}

export async function addMoodEntry(entry: Omit<MoodEntry, 'id' | 'createdAt'>): Promise<MoodEntry> {
  const entries = await loadMoodHistory();
  const newEntry: MoodEntry = {
    ...entry,
    id: `mood_${Date.now()}`,
    createdAt: new Date().toISOString(),
  };
  
  entries.unshift(newEntry);
  
  // Son 100 kayıtı tut
  if (entries.length > 100) {
    entries.splice(100);
  }
  
  await saveMoodHistory(entries);
  return newEntry;
}

export async function getTodaysMood(): Promise<MoodEntry | null> {
  const entries = await loadMoodHistory();
  const today = toLocalDateKey();
  return entries.find(e => e.date === today) || null;
}

// ============ 📸 SCENT JOURNAL ============
export async function loadJournalEntries(): Promise<JournalEntry[]> {
  return loadData(STORAGE_KEYS.JOURNAL_ENTRIES, []);
}

export async function saveJournalEntries(entries: JournalEntry[]): Promise<boolean> {
  return saveData(STORAGE_KEYS.JOURNAL_ENTRIES, entries);
}

export async function addJournalEntry(entry: Omit<JournalEntry, 'id' | 'createdAt' | 'updatedAt'>): Promise<JournalEntry> {
  const entries = await loadJournalEntries();
  const now = new Date().toISOString();
  const newEntry: JournalEntry = {
    ...entry,
    id: `journal_${Date.now()}`,
    createdAt: now,
    updatedAt: now,
  };
  
  entries.unshift(newEntry);
  await saveJournalEntries(entries);
  return newEntry;
}

export async function updateJournalEntry(id: string, updates: Partial<JournalEntry>): Promise<JournalEntry | null> {
  const entries = await loadJournalEntries();
  const index = entries.findIndex(e => e.id === id);
  
  if (index === -1) return null;
  
  entries[index] = {
    ...entries[index],
    ...updates,
    updatedAt: new Date().toISOString(),
  };
  
  await saveJournalEntries(entries);
  return entries[index];
}

export async function deleteJournalEntry(id: string): Promise<boolean> {
  const entries = await loadJournalEntries();
  const updated = entries.filter(e => e.id !== id);
  return saveJournalEntries(updated);
}

export async function getJournalEntriesForParfum(parfumId: string): Promise<JournalEntry[]> {
  const entries = await loadJournalEntries();
  return entries.filter(e => e.parfumId === parfumId);
}

// ============ 🎲 SPIN WHEEL HISTORY ============
export async function loadSpinHistory(): Promise<SpinResult[]> {
  return loadData(STORAGE_KEYS.SPIN_HISTORY, []);
}

export async function saveSpinHistory(history: SpinResult[]): Promise<boolean> {
  return saveData(STORAGE_KEYS.SPIN_HISTORY, history);
}

export async function addSpinResult(parfumId: string): Promise<SpinResult> {
  const history = await loadSpinHistory();
  const result: SpinResult = {
    parfum: { id: parfumId } as any, // Sadece ID sakla, tam parfüm context'ten alınacak
    spinAt: new Date().toISOString(),
    wasUsed: false,
  };
  
  history.unshift(result);
  
  // Son 50 sonucu tut
  if (history.length > 50) {
    history.splice(50);
  }
  
  await saveSpinHistory(history);
  return result;
}

// ============ 🔔 NOTIFICATION PREFERENCES ============
const defaultNotificationPrefs: NotificationPreferences = {
  enabled: false, // izin istenene kadar kapalı; Profil → Bildirimler'den açılır
  sabah: true,
  aksam: true,
  seri: true,
  haftalik: true,
  aylik: true,
  azalan: true,
  lab: true,
  geri: true,
  weatherSuggestions: true,
  specialDayReminders: true,
  dailyMoodCheck: false,
  discoveryTips: true,
  reminderTime: '09:00',
};

export async function loadNotificationPreferences(): Promise<NotificationPreferences> {
  // Eski kayıtlarda yeni alanlar yok → varsayılanlarla birleştir
  return { ...defaultNotificationPrefs, ...(await loadData<Partial<NotificationPreferences>>(STORAGE_KEYS.NOTIFICATION_PREFS, {})) };
}

export async function saveNotificationPreferences(prefs: NotificationPreferences): Promise<boolean> {
  return saveData(STORAGE_KEYS.NOTIFICATION_PREFS, prefs);
}

// ============ EXTENDED LOAD ALL DATA ============
export async function loadAllUserDataExtended(defaultPrefs: UserPreferences) {
  const [
    preferences, 
    onboarding, 
    favorites, 
    collections, 
    recentlyViewed, 
    searchHistory,
    scentCalendar,
    moodHistory,
    journalEntries,
    spinHistory,
    notificationPrefs,
    sotdHistory,
    streakData,
    performanceLogs,
  ] = await Promise.all([
    loadUserPreferences(defaultPrefs),
    loadOnboardingStatus(),
    loadFavorites(),
    loadCollections(),
    loadRecentlyViewed(),
    loadSearchHistory(),
    loadScentCalendar(),
    loadMoodHistory(),
    loadJournalEntries(),
    loadSpinHistory(),
    loadNotificationPreferences(),
    loadSotdHistory(),
    loadStreakData(),
    loadPerformanceLogs(),
  ]);

  return {
    preferences,
    isOnboardingComplete: onboarding.isComplete,
    currentStep: onboarding.currentStep,
    favorites,
    collections,
    recentlyViewed,
    searchHistory,
    scentCalendar,
    moodHistory,
    journalEntries,
    spinHistory,
    notificationPrefs,
    sotdHistory,
    streakData,
    performanceLogs,
  };
}

// ============ 🏆 SOTD (Scent of the Day) ============
export async function loadSotdHistory(): Promise<SOTDEntry[]> {
  return loadData(STORAGE_KEYS.SOTD_HISTORY, []);
}

export async function saveSotdHistory(entries: SOTDEntry[]): Promise<boolean> {
  return saveData(STORAGE_KEYS.SOTD_HISTORY, entries);
}

export async function addSotdEntry(parfumId: string, weather?: any, etkinlik?: SOTDEntry['etkinlik']): Promise<SOTDEntry> {
  const history = await loadSotdHistory();
  const today = toLocalDateKey();
  
  // Check if today already has SOTD
  const existingIndex = history.findIndex(e => e.date === today);
  
  const entry: SOTDEntry = {
    id: `sotd_${Date.now()}`,
    parfumId,
    date: today,
    weather,
    ...(etkinlik ? { etkinlik } : {}),
    createdAt: new Date().toISOString()
  };

  if (existingIndex >= 0) {
    history[existingIndex] = entry; // Override today's pick
  } else {
    history.unshift(entry);
  }

  await saveSotdHistory(history);
  return entry;
}

export async function getTodaysSotd(): Promise<SOTDEntry | null> {
  const history = await loadSotdHistory();
  const today = toLocalDateKey();
  return history.find(e => e.date === today) || null;
}

// ============ 🔥 STREAK ============
const defaultStreak: StreakData = {
  currentStreak: 0,
  longestStreak: 0,
  lastSOTDDate: null,
  totalSOTDs: 0,
  badges: []
};

export async function loadStreakData(): Promise<StreakData> {
  return loadData(STORAGE_KEYS.STREAK_DATA, defaultStreak);
}

export async function saveStreakData(data: StreakData): Promise<boolean> {
  return saveData(STORAGE_KEYS.STREAK_DATA, data);
}

// ============ 📊 PERFORMANCE LOGS ============
export async function loadPerformanceLogs(): Promise<PerformanceLog[]> {
  return loadData(STORAGE_KEYS.PERFORMANCE_LOGS, []);
}

export async function savePerformanceLogs(logs: PerformanceLog[]): Promise<boolean> {
  return saveData(STORAGE_KEYS.PERFORMANCE_LOGS, logs);
}

export async function addPerformanceLog(log: Omit<PerformanceLog, 'id' | 'createdAt'>): Promise<PerformanceLog> {
  const logs = await loadPerformanceLogs();
  
  const existingIndex = logs.findIndex(l => l.date === log.date);
  
  const newLog: PerformanceLog = {
    ...log,
    id: `perf_${Date.now()}`,
    createdAt: new Date().toISOString()
  };

  if (existingIndex >= 0) {
    logs[existingIndex] = newLog;
  } else {
    logs.unshift(newLog);
  }

  await savePerformanceLogs(logs);
  return newLog;
}

export async function getTodaysPerformanceLog(): Promise<PerformanceLog | null> {
  const logs = await loadPerformanceLogs();
  const today = toLocalDateKey();
  return logs.find(l => l.date === today) || null;
}

// ============ 💎 ABONELİK ============
interface SubscriptionCache {
  isPremium: boolean;
  updatedAt: string;
}

const defaultSubscriptionCache: SubscriptionCache = {
  isPremium: false,
  updatedAt: new Date(0).toISOString(),
};

export async function saveSubscriptionCache(isPremium: boolean): Promise<boolean> {
  return saveData(STORAGE_KEYS.SUBSCRIPTION_CACHE, {
    isPremium,
    updatedAt: new Date().toISOString(),
  });
}

export async function loadSubscriptionCache(): Promise<SubscriptionCache> {
  return loadData(STORAGE_KEYS.SUBSCRIPTION_CACHE, defaultSubscriptionCache);
}

export async function getCompareCount(): Promise<number> {
  return loadData(STORAGE_KEYS.COMPARE_COUNT, 0);
}

export async function incrementCompareCount(): Promise<number> {
  const count = await getCompareCount();
  const next = count + 1;
  await saveData(STORAGE_KEYS.COMPARE_COUNT, next);
  return next;
}

export async function getFreeViewedParfumIds(): Promise<string[]> {
  return loadData(STORAGE_KEYS.FREE_VIEWED_PARFUMS, []);
}

export async function addFreeViewedParfumId(parfumId: string): Promise<string[]> {
  const ids = await getFreeViewedParfumIds();
  if (ids.includes(parfumId)) return ids;
  const updated = [...ids, parfumId];
  await saveData(STORAGE_KEYS.FREE_VIEWED_PARFUMS, updated);
  return updated;
}



// ============ MAĞAZA MODU: DENENECEKLER LİSTESİ ============
export interface TryItem {
  parfumId: string;
  /** Mağazada denendi mi */
  denendi: boolean;
  addedAt: string;
}

export async function getTryList(): Promise<TryItem[]> {
  return loadData<TryItem[]>(STORAGE_KEYS.TRY_LIST, []);
}

export async function saveTryList(list: TryItem[]): Promise<boolean> {
  return saveData(STORAGE_KEYS.TRY_LIST, list);
}

// ============ YEDEKLEME (dışa aktar / geri yükle) ============
// Telefon değişince veriler kaybolmasın diye kullanıcı verisini tek bir metin halinde dışa aktarır.
// Abonelik önbelleği ve ücretsiz kullanım sayaçları BİLEREK dahil edilmez (abonelik mağazadan geri yüklenir).
const YEDEK_HARIC: string[] = [STORAGE_KEYS.SUBSCRIPTION_CACHE, STORAGE_KEYS.COMPARE_COUNT, STORAGE_KEYS.FREE_VIEWED_PARFUMS, STORAGE_KEYS.ADVISOR_COUNT, STORAGE_KEYS.ANALYTICS, STORAGE_KEYS.CATALOG_CACHE];
const YEDEK_SURUM = 1;

export async function exportBackup(): Promise<string> {
  const keys = Object.values(STORAGE_KEYS).filter(k => !YEDEK_HARIC.includes(k));
  const pairs = await AsyncStorage.multiGet(keys);
  const veri: Record<string, unknown> = {};
  pairs.forEach(([k, v]) => { if (v != null) veri[k] = JSON.parse(v); });
  return JSON.stringify({ uygulama: 'teninde', surum: YEDEK_SURUM, tarih: new Date().toISOString(), veri });
}

/** Yedek metnini geri yükler. Geçersizse hata fırlatır; mevcut veriye dokunmaz. */
export async function importBackup(text: string): Promise<number> {
  let parsed: any;
  try { parsed = JSON.parse(text.trim()); } catch { throw new Error('Yedek metni okunamadı.'); }
  if (!parsed || parsed.uygulama !== 'teninde' || typeof parsed.veri !== 'object') throw new Error('Bu bir Teninde yedeği değil.');
  const allowed = new Set<string>(Object.values(STORAGE_KEYS).filter(k => !YEDEK_HARIC.includes(k)));
  const entries = Object.entries(parsed.veri as Record<string, unknown>).filter(([k]) => allowed.has(k));
  if (!entries.length) throw new Error('Yedekte geri yüklenecek veri yok.');
  await AsyncStorage.multiSet(entries.map(([k, v]) => [k, JSON.stringify(v)]));
  return entries.length;
}


// ============ DOLABIM ============
export async function loadWardrobe(): Promise<WardrobeItem[]> {
  return loadData<WardrobeItem[]>(STORAGE_KEYS.WARDROBE, []);
}

export async function saveWardrobe(items: WardrobeItem[]): Promise<boolean> {
  return saveData(STORAGE_KEYS.WARDROBE, items);
}

// ============ ÖĞRENEN MOTOR ============
/** "Başka" ile geçilen öneriler ve kullanıcının reddettiği tespitler (engine/learning.ts) */
export interface LearningState {
  gecilenler: { parfumId: string; tarih: string; etkinlik?: SOTDEntry['etkinlik'] }[];
  reddedilen: string[];
}

export async function loadLearning(): Promise<LearningState> {
  const s = await loadData<LearningState>(STORAGE_KEYS.LEARNING, { gecilenler: [], reddedilen: [] });
  return { gecilenler: s.gecilenler ?? [], reddedilen: s.reddedilen ?? [] };
}

export async function saveLearning(s: LearningState): Promise<boolean> {
  // Yalnızca son 300 "geçildi" kaydı tutulur (eskilerin etkisi zaten azalıyor)
  return saveData(STORAGE_KEYS.LEARNING, { ...s, gecilenler: s.gecilenler.slice(-300) });
}

// ============ TENİNDE LAB ============
/** Kişisel kalıcılık testleri (engine/lab.ts). Yedeğe dahildir; en yeni test başta. */
export async function loadLab(): Promise<LabTesti[]> {
  const liste = await loadData<LabTesti[]>(STORAGE_KEYS.LAB, []);
  return Array.isArray(liste) ? liste.filter(t => t && Array.isArray(t.gozlemler)) : [];
}

export async function saveLab(testler: LabTesti[]): Promise<boolean> {
  // Son 60 test yeter (eski testlerin kalibrasyona etkisi zaten azalıyor)
  return saveData(STORAGE_KEYS.LAB, testler.slice(0, 60));
}

// ============ ARKADAŞ UYUMU ============
/** Kaydedilen arkadaş profil kodları (yalnızca cihazda; en fazla 10) */
export interface SavedFriend { kod: string; ad: string; eklendi: string }

export async function loadFriends(): Promise<SavedFriend[]> {
  return loadData<SavedFriend[]>(STORAGE_KEYS.FRIENDS, []);
}

export async function saveFriends(list: SavedFriend[]): Promise<boolean> {
  return saveData(STORAGE_KEYS.FRIENDS, list.slice(0, 10));
}

// ============ BUGÜNÜN PLANI ("Bugün ne var?") ============
export interface TodayPlan { date: string; etkinlik: Etkinlik }

export async function loadTodayPlan(): Promise<TodayPlan | null> {
  const plan = await loadData<TodayPlan | null>(STORAGE_KEYS.TODAY_PLAN, null);
  return plan && plan.date === toLocalDateKey() ? plan : null;
}

export async function saveTodayPlan(etkinlik: Etkinlik): Promise<boolean> {
  return saveData(STORAGE_KEYS.TODAY_PLAN, { date: toLocalDateKey(), etkinlik });
}

// ============ KİŞİSEL PARFÜMLER / KATALOG ============
export async function loadCustomPerfumes(): Promise<OzelParfumDeposu> {
  const d = await loadData<OzelParfumDeposu>(STORAGE_KEYS.CUSTOM_PERFUMES, BOS_OZEL_DEPO);
  return { sayac: typeof d.sayac === 'number' ? d.sayac : 0, kayitlar: Array.isArray(d.kayitlar) ? d.kayitlar : [] };
}
export async function saveCustomPerfumes(d: OzelParfumDeposu): Promise<boolean> {
  return saveData(STORAGE_KEYS.CUSTOM_PERFUMES, d);
}
export async function loadCatalogSubmissions(): Promise<KatalogOnerisi[]> {
  const d = await loadData<KatalogOnerisi[]>(STORAGE_KEYS.CATALOG_SUBMISSIONS, []);
  return Array.isArray(d) ? d : [];
}
export async function saveCatalogSubmissions(d: KatalogOnerisi[]): Promise<boolean> {
  return saveData(STORAGE_KEYS.CATALOG_SUBMISSIONS, d);
}
export async function loadCatalogCache(): Promise<KatalogOnbellegi | null> {
  return loadData<KatalogOnbellegi | null>(STORAGE_KEYS.CATALOG_CACHE, null);
}
/** null: önbelleği boşalt (gömülü katalog güncel) */
export async function saveCatalogCache(d: KatalogOnbellegi | null): Promise<boolean> {
  return saveData(STORAGE_KEYS.CATALOG_CACHE, d);
}

/**
 * Kişisel parfüm resmi kataloğa girince: TÜM kullanıcı verisinde kimlikleri taşır ({ u001: 'p196' }).
 * Kişisel parfüm deposu ve katalog önbelleği hariç her anahtar taranır (services/catalogPlan → kimlikleriTasi);
 * yeni bir depolama anahtarı eklendiğinde ayrıca bir şey yapmak gerekmez. Ardından AppContext.reloadFromStorage().
 */
export async function migrateCustomPerfumeIds(eslesme: Record<string, string>): Promise<void> {
  if (!Object.keys(eslesme).length) return;
  const haric = new Set<string>([STORAGE_KEYS.CUSTOM_PERFUMES, STORAGE_KEYS.CATALOG_CACHE, STORAGE_KEYS.CATALOG_SUBMISSIONS]);
  const keys = Object.values(STORAGE_KEYS).filter(k => !haric.has(k));
  const pairs = await AsyncStorage.multiGet(keys);
  const yeni: [string, string][] = [];
  for (const [k, v] of pairs) {
    if (v == null) continue;
    try {
      const once = JSON.parse(v);
      const sonra = kimlikleriTasi(once, eslesme);
      const metin = JSON.stringify(sonra);
      if (metin !== v) yeni.push([k, metin]);
    } catch { /* JSON olmayan değer: dokunma */ }
  }
  if (yeni.length) await AsyncStorage.multiSet(yeni);
}

// ============ BAŞLANGIÇ REHBERİ ============
// "gizli" BİLEREK kaydedilmez: "Gizle" yalnızca o oturum için geçerlidir, uygulama yeniden açılınca kart geri gelir.
export async function loadGuide(): Promise<RehberDurumu> {
  const d = await loadData<Partial<RehberDurumu>>(STORAGE_KEYS.GUIDE, {});
  return { ...BOS_REHBER, ...d, gizli: false };
}

export async function saveGuide(r: RehberDurumu): Promise<boolean> {
  const { gizli: _gizli, ...kalici } = r;
  return saveData(STORAGE_KEYS.GUIDE, kalici);
}

// ============ KOKU DANIŞMANI SAYACI ============
export async function getAdvisorCount(): Promise<number> {
  return loadData(STORAGE_KEYS.ADVISOR_COUNT, 0);
}

export async function incrementAdvisorCount(): Promise<number> {
  const n = (await getAdvisorCount()) + 1;
  await saveData(STORAGE_KEYS.ADVISOR_COUNT, n);
  return n;
}

// ============ ANALİTİK ============
export interface AnalyticsState { id: string; optOut: boolean }

export async function loadAnalyticsState(): Promise<AnalyticsState> {
  const st = await loadData<AnalyticsState | null>(STORAGE_KEYS.ANALYTICS, null);
  if (st?.id) return st;
  const fresh = { id: `anon_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`, optOut: false };
  await saveData(STORAGE_KEYS.ANALYTICS, fresh);
  return fresh;
}

export async function saveAnalyticsState(st: AnalyticsState): Promise<boolean> {
  return saveData(STORAGE_KEYS.ANALYTICS, st);
}
