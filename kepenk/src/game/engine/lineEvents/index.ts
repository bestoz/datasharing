// İş koluna özel olay havuzu: her iş kolunun kendi dertleri, fırsatları ve insanları.
// Her olay birkaç metin varyantı ve rastgele isim/ürün yuvalarıyla gelir; lineMix her oyunun karışımını değiştirir.
import { buildLineEvent, type LEv } from './kit';
import { FOOD_EVENTS } from './food';
import { FOOD_EVENTS_2 } from './food2';
import { MARKET_EVENTS } from './market';
import { MARKET_EVENTS_2 } from './market2';
import { RETAIL_EVENTS } from './retail';
import { RETAIL_EVENTS_2 } from './retail2';
import { SERVICE_EVENTS } from './service';
import { SERVICE_EVENTS_2 } from './service2';

export const LINE_EVENT_DATA: LEv[] = [...FOOD_EVENTS, ...FOOD_EVENTS_2, ...MARKET_EVENTS, ...MARKET_EVENTS_2, ...RETAIL_EVENTS, ...RETAIL_EVENTS_2, ...SERVICE_EVENTS, ...SERVICE_EVENTS_2];
export const LINE_EVENTS = LINE_EVENT_DATA.map(buildLineEvent);
