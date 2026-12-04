// Piyasa baskısı: oyun ilerledikçe iş zorlaşır. İlk yıl yok, 5. yılda tam.
// Yeni rakipler daha sık açılır, mevcutlar dükkanını yeniler, kampanya ve fiyat kırma artar.
import type { GameState } from '../types';
import { clamp } from './util';

export function pressure(s: GameState) {
  return clamp((s.day / 365 - 1) / 4, 0, 1);
}

/** Her yıl dönümünde oyuncuya bir cümle: işler kızışıyor */
export const PRESSURE_NOTES = [
  '',
  '📈 İkinci yıl: mahallede adın duyuldu, rakipler de seni fark etti. Rekabet bundan sonra her yıl biraz daha kızışacak.',
  '📈 Üçüncü yıl: yeni gelen rakipler daha iddialı, eskiler de kendini yeniliyor.',
  '📈 Dördüncü yıl: rakipler kampanyayı ve fiyat kırmayı daha sık deniyor.',
  '📈 Beşinci yıl: piyasa artık en sert hâlinde. Müşteriyi tutmak için sürekli yenilenmek gerek.',
];
