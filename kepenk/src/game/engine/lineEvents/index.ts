// İş koluna özel olay havuzu: her iş kolunun kendi dertleri, fırsatları ve insanları.
// Her olay birkaç metin varyantı ve rastgele isim/ürün yuvalarıyla gelir; lineMix her oyunun karışımını değiştirir.
import { buildLineEvent, type LEv } from './kit';
import { FOOD_EVENTS } from './food';
import { FOOD_EVENTS_2 } from './food2';
import { FOOD_EVENTS_3 } from './food3';
import { FOOD_EVENTS_4 } from './food4';
import { MARKET_EVENTS } from './market';
import { MARKET_EVENTS_2 } from './market2';
import { MARKET_EVENTS_3 } from './market3';
import { RETAIL_EVENTS } from './retail';
import { RETAIL_EVENTS_2 } from './retail2';
import { RETAIL_EVENTS_3 } from './retail3';
import { RETAIL_EVENTS_4 } from './retail4';
import { SERVICE_EVENTS } from './service';
import { SERVICE_EVENTS_2 } from './service2';
import { SERVICE_EVENTS_3 } from './service3';
import { SERVICE_EVENTS_4 } from './service4';
import { CHAIN_EVENTS } from './chains';

export const LINE_EVENT_DATA: LEv[] = [...FOOD_EVENTS, ...FOOD_EVENTS_2, ...FOOD_EVENTS_3, ...FOOD_EVENTS_4, ...MARKET_EVENTS, ...MARKET_EVENTS_2, ...MARKET_EVENTS_3, ...RETAIL_EVENTS, ...RETAIL_EVENTS_2, ...RETAIL_EVENTS_3, ...RETAIL_EVENTS_4, ...SERVICE_EVENTS, ...SERVICE_EVENTS_2, ...SERVICE_EVENTS_3, ...SERVICE_EVENTS_4, ...CHAIN_EVENTS];
export const LINE_EVENTS = LINE_EVENT_DATA.map(buildLineEvent);
