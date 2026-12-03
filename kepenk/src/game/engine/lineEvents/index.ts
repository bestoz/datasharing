// İş koluna özel olay havuzu: her iş kolunun kendi dertleri, fırsatları ve insanları.
// Her olay birkaç metin varyantı ve rastgele isim/ürün yuvalarıyla gelir; lineMix her oyunun karışımını değiştirir.
import { buildLineEvent, type LEv } from './kit';
import { FOOD_EVENTS } from './food';
import { MARKET_EVENTS } from './market';
import { RETAIL_EVENTS } from './retail';
import { SERVICE_EVENTS } from './service';

export const LINE_EVENT_DATA: LEv[] = [...FOOD_EVENTS, ...MARKET_EVENTS, ...RETAIL_EVENTS, ...SERVICE_EVENTS];
export const LINE_EVENTS = LINE_EVENT_DATA.map(buildLineEvent);
