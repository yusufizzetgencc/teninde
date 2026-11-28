/**
 * Eski /tools rotası — araçlar artık "Tenindekiler" sekmesinde. Bildirim, bağlantı veya eski kayıtlardan gelen açılışlar oraya yönlendirilir.
 */
import { Redirect } from 'expo-router';
import React from 'react';

export default function ToolsRedirect() {
  return <Redirect href="/(tabs)/tenindekiler" />;
}
