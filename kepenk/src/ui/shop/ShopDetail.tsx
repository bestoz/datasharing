import { useEffect, useRef, useState } from 'react';
import { Icon, stripEmoji, type IconName } from '../icons';
import { markIntendedScroll, useGame } from '../../store';
import type { GameState, Shop, StaffRole } from '../../game/types';
import { getLine, hasGoods, isServiceLine } from '../../game/data/lines';
import { askidaName, hasVeresiye, wiltLine } from '../../game/engine/lineText';
import { getCity, getNb } from '../../game/data/cities';
import { ADDONS, ADDON_MAP, CAMPAIGNS, DECOR_MAP, DECOR_STYLES, SIGNS, SIGN_MAP } from '../../game/data/decor';
import { suppliersFor, SUPPLIER_MAP } from '../../game/data/suppliers';
import * as A from '../../game/engine/actions';
import { pathUpgrade } from '../../game/engine/paths';
import { FAIR_PRICE, FAMILY_END, familyHelp, activeCategories, attractiveness, capacity, categoryAvailable, categoryDemandPerCustomer, categoryQuality, competitorAttract, marketPrice, marketShare, needsDept, neighborAvg, potential, rivalsOf, shopMix, siblingsOf, unitCost, upgradeFits, OUTSIDE, segments, SEGMENT_ICONS, SEGMENT_NAMES, type Segment } from '../../game/engine/demand';
import { dayCtx } from '../../game/engine/economy';
import { expectedWage, ROLE_INFO, rolesAvailable, roleName, severance, staffCost } from '../../game/engine/staff';
import { fmtDate, fmtNum, fmtPct, fmtTL } from '../../game/engine/util';
import { B2B, VAN_PER, acceptB2B, b2bAvailable, buyVan, cancelB2B, sellVan, vanCost, vanMonthly, PLATFORMS, joinPlatform, leavePlatform, platformEligibility } from '../../game/engine/b2b';
import { COMPLIANCE_MAP, complianceCost, complianceFor, isCompliant, renewCompliance } from '../../game/engine/compliance';
import { replyReview, reviewIncentive, buyFakeReviews } from '../../game/engine/reviews';
import { SOCIAL_MANAGERS, setSocial, type SocialManager } from '../../game/engine/social';
import { shopValue } from '../../game/engine/finance';
import { ownerSpot, spotText } from '../../game/engine/ownerSpot';
import * as M from '../../game/engine/midgame';
import { cleanGraffiti, cleanGraffitiCost } from '../../game/engine/graffiti';
import { traitsOf } from '../../game/engine/traits';
import { PERSONA } from '../../game/engine/rivals';
import { CAST_INFO, castOf, relWord } from '../../game/engine/cast';
import { introFor, nextTab, tabIsNew, tabOpen } from '../../game/engine/unlocks';
import { NewsList } from '../shared/News';
import { HOURS_UNLOCK_DAY, defaultHours, fmtHour, hoursUnlocked, lateIsNormal, shopHours, staffing } from '../../game/engine/hours';
import { Bar, Btn, Dots, GLOSSARY, Help, Hint, LineChart, Modal, Money, Panel, Stars, Stat, Tag, useIsMobile } from '../components';
import { ShopCanvas } from '../pixel/ShopCanvas';
import { Feed } from '../screens/Dashboard';
import { SegmentBar, SignStyle } from '../shared/Pickers';
import { LineIcon } from '../pixel/LineIcon';

type T = 'ozet' | 'urunler' | 'tedarik' | 'personel' | 'gorunum' | 'mahalle' | 'pazarlama' | 'toptan' | 'evrak' | 'ayar';

type G = 'ozet' | 'urun' | 'ekip' | 'musteri' | 'dukkan';
const GROUPS: { id: G; label: string; icon: IconName; tabs: T[] }[] = [
  { id: 'ozet', label: 'Özet', icon: 'dashboard', tabs: ['ozet'] },
  { id: 'urun', label: 'Ürünler', icon: 'basket', tabs: ['urunler', 'tedarik'] },
  { id: 'ekip', label: 'Personel', icon: 'users', tabs: ['personel'] },
  { id: 'musteri', label: 'Müşteri', icon: 'megaphone', tabs: ['pazarlama', 'mahalle'] },
  { id: 'dukkan', label: 'Dükkan', icon: 'roller', tabs: ['gorunum', 'ayar', 'evrak', 'toptan'] },
];
/** her ana başlıkta en son bakılan alt bölüm */
const lastSub: Partial<Record<G, T>> = {};

function useAct() {
  return useGame((s) => s.act);
}
function useAsk() {
  return useGame((s) => s.confirm);
}

export default function ShopDetail({ shop }: { shop: Shop }) {
  const g = useGame((s) => s.game)!;
  const rawTab = useGame((s) => s.shopTab) as T;
  const tab: T = tabOpen(g, rawTab) ? rawTab : 'ozet';
  const seenNow = !!g.flags[`seenTab-${tab}`];
  const setTab = useGame((s) => s.setShopTab);
  const openShop = useGame((s) => s.openShop);
  const act = useAct();
  useEffect(() => {
    if (!seenNow) act((st) => void (st.flags[`seenTab-${tab}`] = true), true);
  }, [tab, seenNow, act]);
  const line = getLine(shop.lineId);
  const nb = getNb(shop.nbId);
  const here = g.owner.shopId === shop.id;
  const spot = ownerSpot(g, shop);
  const navRef = useRef<HTMLDivElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const svc = isServiceLine(shop.lineId);
  const tabs = ([
    { id: 'ozet', label: 'Özet' },
    { id: 'urunler', label: svc ? 'Hizmetler' : 'Ürünler' },
    ...(hasGoods(shop.lineId) ? [{ id: 'tedarik' as T, label: 'Tedarik' }] : []),
    { id: 'personel', label: 'Personel' },
    { id: 'pazarlama', label: 'Reklam ve yorum' },
    { id: 'mahalle', label: 'Mahalle' },
    { id: 'gorunum', label: 'Görünüm' },
    { id: 'ayar', label: 'Ayarlar' },
    { id: 'evrak', label: 'Evrak' },
    ...(B2B[shop.lineId] ? [{ id: 'toptan' as T, label: 'Toptan' }] : []),
  ] as { id: T; label: string }[]).filter((x) => tabOpen(g, x.id));
  // 10 bölüm 5 ana başlıkta toplanır: oyuncu bir bakışta kaybolmasın
  const groups = GROUPS.map((gr) => ({ ...gr, label: gr.id === 'urun' && svc ? 'Hizmetler' : gr.label, open: tabs.filter((x) => gr.tabs.includes(x.id)) })).filter((gr) => gr.open.length);
  const group = groups.find((gr) => gr.tabs.includes(tab)) ?? groups[0];
  lastSub[group.id] = tab;
  const upcoming = nextTab(g, shop.lineId);
  const intro = introFor(tab, shop.lineId);
  const cols = groups.length;
  const idx = Math.max(0, tabs.findIndex((x) => x.id === tab));
  const prev = tabs[idx - 1];
  const next = tabs[idx + 1];
  const pick = (t: T, scroll = false) => {
    setTab(t);
    if (t === 'urunler' && !g.flags.seenProducts) act((s) => void (s.flags.seenProducts = true), true);
    if (t === 'personel' && !g.flags.seenStaff) act((s) => void (s.flags.seenStaff = true), true);
    if (!g.flags[`seenTab-${t}`]) act((s) => void (s.flags[`seenTab-${t}`] = true), true);
    if (scroll) {
      markIntendedScroll();
      requestAnimationFrame(() => navRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    }
  };
  return (
    <div>
      <div className="page-h">
        <div>
          <div className="row">
            <Btn small kind="ghost" onClick={() => openShop(null)}>
              ← {g.shops.length > 1 ? 'Dükkanlar' : 'Dükkanım'}
            </Btn>
            <h1>
              <LineIcon id={shop.lineId} size={30} /> {shop.name}
            </h1>
            <Tag>{line.tiers[shop.tier].name}</Tag>
            {shop.usesBrand && <Tag tone="info">®️ Markalı</Tag>}
          </div>
          <p>
            {nb.district && nb.district !== nb.name ? `${nb.name}, ${nb.district}` : nb.name} · {getCity(shop.cityId).name}
          </p>
        </div>
        <div className="row">
          {g.shops.length > 1 && (
            <select className="shop-select" value={shop.id} onChange={(e) => openShop(e.target.value)}>
              {g.shops.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          )}
          {g.shops.length > 1 &&
            g.shops.map((s) => (
              <button key={s.id} className={`idea shop-chip ${s.id === shop.id ? 'on' : ''}`} onClick={() => openShop(s.id)} title={s.name} style={s.id === shop.id ? { borderColor: 'var(--accent)', color: 'var(--text)' } : {}}>
                <LineIcon id={s.lineId} size={16} /> {s.name.slice(0, 14)}
              </button>
            ))}
          <Btn kind={here ? 'good' : 'normal'} onClick={() => act((s) => A.setOwnerShop(s, here ? null : shop.id))} title={spotText(spot, shop.lineId).hint}>
            {here ? spotText(spot, shop.lineId).here : spotText(spot, shop.lineId).go}
          </Btn>
        </div>
      </div>
      <div className="shop-top">
        <div className="scene-wrap">
          <ShopCanvas g={g} shop={shop} />
          <div className="scene-badge">
            {shop.closedUntil > g.day && <Tag tone="warn">{shop.closedReason}</Tag>}
            {shop.equipment.broken && <Tag tone="bad">Arıza</Tag>}
            {shop.flooded > 0 && <Tag tone="bad">Su hasarı</Tag>}
          </div>
        </div>
        <NewsList g={g} shopId={shop.id} />
      </div>
      <div className="shop-nav" ref={navRef} style={{ ['--n' as string]: cols }}>
        {groups.map((gr) => {
          const fresh = gr.open.some((x) => tabIsNew(g, x.id) && x.id !== tab);
          const go = gr.open.find((x) => x.id === lastSub[gr.id]) ?? gr.open[0];
          return (
            <button key={gr.id} className={`sn-tab ${gr.id === group.id ? 'on' : ''}`} onClick={() => pick(go.id, true)}>
              <Icon name={gr.icon} size={20} />
              <span className="sn-l">{gr.label}</span>
              <span className="sn-s">{gr.label}</span>
              {gr.id === 'ekip' && shop.staff.length > 0 && <i className="sn-b">{shop.staff.length}</i>}
              {fresh && <i className="sn-new">Yeni</i>}
            </button>
          );
        })}
      </div>
      {group.open.length > 1 && (
        <div className="sub-nav">
          {group.open.map((x) => (
            <button key={x.id} className={`sub-b ${x.id === tab ? 'on' : ''}`} onClick={() => pick(x.id)}>
              {x.label}
              {tabIsNew(g, x.id) && x.id !== tab && <i className="sn-new">Yeni</i>}
            </button>
          ))}
        </div>
      )}
      {upcoming && (
        <div className="sn-next">
          <Icon name="calendar" size={14} />
          {upcoming.waitFor ? (
            <span>
              Önce yeni açılan <b>{upcoming.waitFor}</b> bölümüne bir göz at, sonra sıradaki bölüm açılır.
            </span>
          ) : (
            <span>
              Yeni bölümler oyun ilerledikçe açılır. Sıradaki: <b>{upcoming.u.name}</b>, yaklaşık {upcoming.inDays} gün sonra.
            </span>
          )}
        </div>
      )}
      {intro && !g.flags[`intro-${tab}`] && (
        <div className="tab-intro">
          <Icon name="help" size={18} />
          <div>
            <b>{intro.title}</b>
            <p>{intro.text}</p>
          </div>
          <button className="btn small" onClick={() => act((s) => void (s.flags[`intro-${tab}`] = true), true)}>
            Anladım
          </button>
        </div>
      )}
      <div
        className="shop-body"
        onTouchStart={(e) => {
          const el = e.target as HTMLElement;
          if (el.closest('input, select, textarea, .chart, .barchart, canvas')) return (touch.current = null);
          touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
        }}
        onTouchEnd={(e) => {
          const s0 = touch.current;
          touch.current = null;
          if (!s0) return;
          const dx = e.changedTouches[0].clientX - s0.x;
          const dy = e.changedTouches[0].clientY - s0.y;
          if (Math.abs(dx) > 70 && Math.abs(dy) < 45) {
            const to = dx < 0 ? next : prev;
            if (to) pick(to.id, true);
          }
        }}
      >
      {tab === 'ozet' && <Overview g={g} shop={shop} />}
      {tab === 'urunler' && <Products g={g} shop={shop} />}
      {tab === 'tedarik' && <Supply g={g} shop={shop} />}
      {tab === 'personel' && <StaffTab g={g} shop={shop} />}
      {tab === 'gorunum' && <Look g={g} shop={shop} />}
      {tab === 'mahalle' && <Area g={g} shop={shop} />}
      {tab === 'pazarlama' && <Marketing g={g} shop={shop} />}
      {tab === 'toptan' && <Wholesale g={g} shop={shop} />}
      {tab === 'evrak' && <Docs g={g} shop={shop} />}
      {tab === 'ayar' && <Settings g={g} shop={shop} />}
      </div>
      <div className="shop-pager">
        {prev ? (
          <button className="sp-b" onClick={() => pick(prev.id, true)}>
            <span>← Önceki</span>
            <b>{prev.label}</b>
          </button>
        ) : (
          <span />
        )}
        {next ? (
          <button className="sp-b r" onClick={() => pick(next.id, true)}>
            <span>Sonraki →</span>
            <b>{next.label}</b>
          </button>
        ) : (
          <span />
        )}
      </div>
    </div>
  );
}


// ======================= ÖZET =======================
function Overview({ g, shop }: { g: GameState; shop: Shop }) {
  const act = useAct();
  const line = getLine(shop.lineId);
  const ctx = dayCtx(g.day);
  const att = attractiveness(g, shop);
  const pot = potential(g, shop, ctx);
  const share = marketShare(g, shop, att.A);
  const cap = capacity(g, shop);
  const st = shop.stats.slice(-60);
  const last7 = shop.stats.slice(-7);
  const avg = (k: 'customers' | 'revenue' | 'profit' | 'turned') => (last7.length ? last7.reduce((a, x) => a + x[k], 0) / last7.length : 0);
  const next = line.tiers[shop.tier + 1];
  const can = A.canUpgradeTier(g, shop);
  const factors: [string, number, string][] = [
    ['Fiyat', att.priceF, 'Semtin alım gücüne göre fiyat algısı'],
    ['Kalite', att.qualityF, 'Tedarikçi/ürün kalitesi vs beklenti'],
    ['İtibar', att.repF, 'Hizmet, stok, temizlik'],
    ['Dekor & tabela', att.decorF, 'Tarzın semte uygunluğu'],
    // bilinirlik çarpanı en fazla 1: %80 bilinirlik iyi sayılsın, yoksa hep "geliştir" listesinde çıkıyordu
    ['Bilinirlik', att.awF / 0.85, 'Kaç kişi seni tanıyor'],
    ['Büyüklük', att.tierF, 'Dükkan seviyesi'],
    ['Bakım', att.condF, 'Dükkanın durumu'],
    ['Kampanya', att.campF, 'Aktif kampanyalar'],
    ['Komşuluk', att.neighF, 'Komşu esnafla ilişki'],
    ['Diğer', att.otherF, 'Puan, sosyal medya, veresiye, eklentiler…'],
  ];
  return (
    <div>
      <div className="shop-hero">
        <div className="col">
          <div className="grid g3 ov-stats">
            <Stat label="Müşteri/gün" value={Math.round(avg('customers'))} sub={`Kapasite ${Math.round(cap)} · kaçan ${Math.round(avg('turned'))}`} tone={avg('turned') > avg('customers') * 0.15 ? 'warn' : undefined} />
            <Stat label="Ciro/gün" value={fmtTL(avg('revenue'))} sub={`Bu ay ${fmtTL(shop.month.revenue)}`} />
            <Stat label="Günlük kâr" value={<Money v={avg('profit')} />} sub={<>Geçen ay <Money v={shop.lastMonth.profit} /></>} />
          </div>
          <Bar value={shop.reputation} tone="auto" label={<><span>Müşteri memnuniyeti (itibar) <Hint text={GLOSSARY.itibar} /></span><span>{Math.round(shop.reputation)}/100</span></>} />
          <Bar value={shop.awareness} label={<><span>Bilinirlik <Hint text={GLOSSARY.bilinirlik} /></span><span>{Math.round(shop.awareness)}/100</span></>} />
          {g.day - shop.openedDay >= 30 && (
            <div className="regs">
              <Bar value={shop.regulars ?? 0} tone="good" label={<><span>Müdavimler <Hint text="Seni tercih eden sadık müşteriler. İyi hizmetle yavaş yavaş birikir, sıra ve boş raf onları kaçırır. Müdavimi çok olan dükkan, yanına rakip açılınca daha az müşteri kaybeder." /></span><span>{Math.round(shop.regulars ?? 0)}/100</span></>} />
              <div className="row between regs-f">
                <span className="small muted">{M.regularsWord(shop.regulars ?? 0)}</span>
                {(shop.regulars ?? 0) < 95 ? (
                  <Btn small onClick={() => act((s) => M.regularsNight(s, shop.id))}>
                    Müdavim akşamı ({fmtTL(M.regularsNightCost(g, shop))})
                  </Btn>
                ) : (
                  <span className="small good">Müdavim kadron dolu</span>
                )}
              </div>
            </div>
          )}
          {shop.decor.condition < 60 && <Bar value={shop.decor.condition} tone="auto" label={<><span>Dükkan bakımı (düşük)</span><span>{Math.round(shop.decor.condition)}%</span></>} />}
          {shop.equipment.condition < 60 && <Bar value={shop.equipment.condition} tone="auto" label={<><span>{line.equipment} (yıpranmış)</span><span>{Math.round(shop.equipment.condition)}%</span></>} />}
          <div className="row between">
            <span>
              <Stars n={shop.rating} /> {shop.rating.toFixed(1)} <span className="muted small">({shop.reviewCount} yorum)</span>
            </span>
          </div>
        </div>
      </div>
      <div className="grid g3">
        <Panel fold title="Müşteri seni neden seçiyor?">
          {(() => {
            const sorted = [...factors].sort((a, b) => b[1] - a[1]);
            const strong = sorted.filter((f) => f[1] >= 1.03).slice(0, 3);
            const weak = sorted.filter((f) => f[1] <= 0.97).reverse().slice(0, 3);
            return (
              <div className="sw">
                <div>
                  <b className="good">Güçlü yanların</b>
                  {strong.length ? strong.map(([n, , d]) => <div key={n} className="sw-i up"><span>{n}</span><small>{d}</small></div>) : <div className="small muted">Henüz öne çıkan bir yanın yok.</div>}
                </div>
                <div>
                  <b className="bad">Geliştirmen gerekenler</b>
                  {weak.length ? weak.map(([n, , d]) => <div key={n} className="sw-i down"><span>{n}</span><small>{d}</small></div>) : <div className="small muted">Belirgin bir eksiğin yok, böyle devam.</div>}
                </div>
              </div>
            );
          })()}
        </Panel>
        <Panel title="Büyüme">
          {g.owner.shopId === shop.id && (
            <div className="spot-next" style={{ marginBottom: 10 }}>
              <b>Patron olarak yerin: {spotText(ownerSpot(g, shop), shop.lineId).here}.</b> {spotText(ownerSpot(g, shop), shop.lineId).next ?? ''}
            </div>
          )}
          {next ? (
            <div className="col">
              <div>
                Sonraki seviye: <b>{next.name}</b>
              </div>
              <div className="small muted">
                Kapasite {line.tiers[shop.tier].capacity} → {next.capacity}, kira x{(next.rentMult / line.tiers[shop.tier].rentMult).toFixed(1)}, yeni reyonlar açılır. Gereken itibar {next.minRep}.
              </div>
              <Btn kind="primary" disabled={!can.ok || g.cash < A.tierUpgradeCost(g, shop)} onClick={() => act((s) => A.upgradeTier(s, shop.id))}>
                Büyüt ({fmtTL(A.tierUpgradeCost(g, shop))})
              </Btn>
              {pathUpgrade(g) < 1 && <div className="small good">Yol ayrımındaki seçimin sayesinde bu büyütme %30 indirimli.</div>}
              {!can.ok && <div className="small warn">{can.msg}</div>}
              {!upgradeFits(shop.lineId, shop.tier, shop.nbId) && <div className="small warn">Dikkat: {next.name} bu semtin müşterisine pek uymuyor. Büyüyünce müşterin azalabilir, başka bir semtte şube açmak daha iyi olabilir.</div>}
            </div>
          ) : (
            <div className="muted">En büyük seviyedesin. Şube açarak zincirleş!</div>
          )}
          <div style={{ marginTop: 10 }}>
            <div className="small muted">İpucu: Patron burada çalışırsa çalışan kaçağı olmaz, itibar ve kapasite artar.</div>
          </div>
        </Panel>
      </div>

    </div>
  );
}

// ======================= ÜRÜNLER =======================
function Products({ g, shop }: { g: GameState; shop: Shop }) {
  const act = useAct();
  const line = getLine(shop.lineId);
  const mix = shopMix(g, shop);
  const avail = line.categories.filter((c) => categoryAvailable(g, shop, c));
  const locked = line.categories.filter((c) => !categoryAvailable(g, shop, c) && (c.maxTier === undefined || shop.tier <= c.maxTier));
  const nb = getNb(shop.nbId);
  const mobile = useIsMobile(720);
  return (
    <div className="col" style={{ gap: 14 }}>
      <Panel
        title="Ürün grupları & fiyatlar"
        right={
          <div className="row">
            <span className="small muted">Tüm fiyatlar:</span>
            {[0.9, 1, 1.1, 1.2, 1.35].map((m) => (
              <Btn key={m} small onClick={() => act((s) => A.setAllPrices(s, shop.id, m))}>
                %{Math.round(m * 100)}
              </Btn>
            ))}
          </div>
        }
        className="flush"
      >
        {mobile ? (
          <div className="pc-list">
            {avail.map((c) => {
              const p = shop.products[c.id];
              const mp = marketPrice(g, c);
              const uc = unitCost(g, shop, c);
              const price = mp * p.priceMult;
              const days = p.avgSales > 0 ? p.stock / p.avgSales : 0;
              const pl = priceLabel(p.priceMult, nb.pp);
              return (
                <div key={c.id} className={`pc ${p.enabled ? '' : 'off'}`}>
                  <div className="pc-h">
                    <b>{c.name}</b>
                    <span className={`pc-s ${!c.service && days < 0.6 ? 'bad' : ''}`}>{c.service ? 'Hizmet' : `Stok ${fmtNum(p.stock)} ${c.unit} · ${days.toFixed(1).replace('.', ',')} gün`}</span>
                  </div>
                  {p.enabled ? (
                    <>
                      <div className="slider">
                        <input type="range" min={60} max={250} step={5} value={Math.round(p.priceMult * 100)} onChange={(e) => act((s) => A.setPrice(s, shop.id, c.id, Number(e.target.value) / 100), true)} />
                        <span className="pc-p">{fmtTL(price)}</span>
                      </div>
                      <div className="pc-m">
                        <span className={pl.cls}>{pl.text}</span> · satış başı {price - uc >= 0 ? 'kâr' : 'zarar'} {fmtTL(Math.abs(price - uc))}
                      </div>
                      <div className="pc-f">
                        <span>
                          Piyasa {fmtTL(mp)} · Alış {fmtTL(uc)} · Günde {fmtNum(p.avgSales)} satış
                          {p.lostToday > 0.5 && <span className="bad"> · {fmtNum(p.lostToday)} kaçtı</span>}
                        </span>
                        <button className="link" onClick={() => act((s) => A.toggleCategory(s, shop.id, c.id))}>
                          Satıştan kaldır
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="pc-f">
                      <span>Satışta değil.</span>
                      <button className="link" onClick={() => act((s) => A.toggleCategory(s, shop.id, c.id))}>
                        Satışa koy
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
        <table className="t stack">
          <thead>
            <tr>
              <th>Ürün grubu</th>
              <th className="r">Stok</th>
              <th className="r">Talep/gün</th>
              <th className="r">Piyasa fiyatı</th>
              <th style={{ minWidth: 200 }}>Senin fiyatın</th>
              <th className="r">Alış fiyatı</th>
              <th className="r">
                Marj <Hint text={GLOSSARY.marj} />
              </th>
              <th>Kalite</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {avail.map((c) => {
              const p = shop.products[c.id];
              const mp = marketPrice(g, c);
              const uc = unitCost(g, shop, c);
              const price = mp * p.priceMult;
              const margin = (price - uc) / price;
              const days = p.avgSales > 0 ? p.stock / p.avgSales : 0;
              const dem = categoryDemandPerCustomer(g, shop, c, mix.price);
              return (
                <tr key={c.id} className={p.enabled ? '' : 'disabled'}>
                  <td>
                    <b>{c.name}</b>
                    <div className="small muted">
                      {c.service ? 'Hizmet' : `${c.perish >= 0.1 ? 'Çabuk bozulur' : c.perish > 0 ? 'Bozulabilir' : 'Dayanıklı'}`}
                      {c.premium ? ` · Lüks %${Math.round(c.premium * 100)}` : ''}
                      {c.imported ? ' · İthal (kur riski)' : ''}
                    </div>
                  </td>
                  <td className="r">{c.service ? '—' : <span className={days < 0.6 ? 'bad' : ''}>{fmtNum(p.stock)} {c.unit} <span className="muted small">({days.toFixed(1)}g)</span></span>}</td>
                  <td className="r">
                    {fmtNum(p.avgSales)}
                    {p.lostToday > 0.5 && <div className="small bad">-{fmtNum(p.lostToday)} kaçtı</div>}
                  </td>
                  <td className="r">{fmtTL(mp)}</td>
                  <td>
                    <div className="slider">
                      <input type="range" min={60} max={250} step={5} value={Math.round(p.priceMult * 100)} onChange={(e) => act((s) => A.setPrice(s, shop.id, c.id, Number(e.target.value) / 100), true)} />
                      <span className="mono small" style={{ width: 70, textAlign: 'right' }}>
                        {fmtTL(price)}
                      </span>
                    </div>
                    <div className={`small ${priceLabel(p.priceMult, nb.pp).cls}`}>
                      {priceLabel(p.priceMult, nb.pp).text} · satış başı {price - uc >= 0 ? 'kâr' : 'zarar'} {fmtTL(Math.abs(price - uc))}
                    </div>
                  </td>
                  <td className="r">{fmtTL(uc)}</td>
                  <td className={`r ${margin < 0 ? 'bad' : margin > 0.3 ? 'good' : ''}`}>{fmtPct(margin, 0)}</td>
                  <td>
                    <Stars n={categoryQuality(g, shop, c)} />
                  </td>
                  <td>
                    <Btn small onClick={() => act((s) => A.toggleCategory(s, shop.id, c.id))}>
                      {p.enabled ? 'Satıştan kaldır' : 'Satışa koy'}
                    </Btn>
                  </td>
                </tr>
              );
              void dem;
            })}
          </tbody>
        </table>
        )}
        <div style={{ padding: '8px 12px' }}>
          <Help>
            Kaydırıcıyı sağa çekersen fiyat artar: her satıştan daha çok kazanırsın ama daha az kişi alır. Orta nokta piyasa fiyatıdır. Bu semtte ({nb.name}) alım gücü {nb.pp}/5: {nb.pp <= 2 ? 'müşteri fiyata çok hassas, pahalı ve lüks ürün zor satar.' : nb.pp >= 4 ? 'müşteri kaliteye önem verir, biraz pahalı olmak sorun değil.' : 'dengeli bir müşteri kitlesi.'} Ani büyük zamlar müşteride kötü iz bırakır.
          </Help>
        </div>
      </Panel>
      <Panel fold title="Reyonlar & yeni bölümler" right={<span className="small muted">Dükkan büyüdükçe yeni reyonlar açılır</span>}>
        {!locked.length && <div className="muted">Bu seviyedeki tüm bölümler açık.</div>}
        <div className="cards" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))' }}>
          {locked.map((c) => {
            const tierOk = (c.minTier ?? 0) <= shop.tier;
            const cost = A.deptCost(g, shop, c.id);
            const reason = !tierOk ? `Dükkan “${line.tiers[c.minTier ?? 0].name}” olmalı` : c.imported && !g.company.importLicense ? 'İthalat belgesi gerekli (Şirket)' : c.tekel && !shop.addons.includes('tekel') ? 'Tekel satış belgesi gerekli (Dükkan & Ekipman)' : '';
            return (
              <div key={c.id} className={`card ${reason ? 'off' : ''}`} style={{ cursor: 'default' }}>
                <div className="card-h" style={{ fontSize: 14 }}>
                  {c.name}
                </div>
                <p>
                  Piyasa fiyatı {fmtTL(marketPrice(g, c))}/{c.unit}
                  {c.premium ? ` · lüks ürün: ${nb.pp >= 4 ? 'bu semtte iyi gider' : nb.pp <= 2 ? 'bu semtte zor satar' : 'orta'}` : ''}
                </p>
                {reason ? (
                  <Tag tone="warn">{reason}</Tag>
                ) : needsDept(c) ? (
                  <Btn small kind="primary" disabled={g.cash < cost} onClick={() => act((s) => A.buyDept(s, shop.id, c.id))}>
                    Reyonu aç ({fmtTL(cost)})
                  </Btn>
                ) : (
                  <Btn small onClick={() => act((s) => A.toggleCategory(s, shop.id, c.id))}>
                    Satışa aç
                  </Btn>
                )}
              </div>
            );
          })}
        </div>
      </Panel>
    </div>
  );
}

function priceLabel(mult: number, pp: number) {
  const fair = FAIR_PRICE[pp];
  if (mult < 0.92) return { text: 'Ucuz', cls: 'good' };
  if (mult <= fair + 0.05) return { text: 'Normal', cls: 'muted' };
  if (mult <= fair + 0.2) return { text: 'Biraz pahalı', cls: 'warn' };
  return { text: 'Bu semt için pahalı', cls: 'bad' };
}

// ======================= TEDARİK =======================
function Supply({ g, shop }: { g: GameState; shop: Shop }) {
  const act = useAct();
  const [nego, setNego] = useState<A.NegoSession | null>(null);
  const sups = suppliersFor(shop.lineId);
  const startNego = (supId: string) => {
    let out: A.NegoSession | string = '';
    act((s) => {
      out = A.startNegotiation(s, supId);
      return typeof out === 'string' ? { ok: false, msg: out } : undefined;
    });
    if (typeof out !== 'string') setNego(out);
  };
  const tactic = (t: string) => {
    if (!nego) return;
    let out: A.NegoSession = nego;
    act((s) => {
      out = A.negotiate(s, nego, t);
    }, true);
    setNego(out);
  };
  return (
    <div className="col" style={{ gap: 14 }}>
      <Panel title="Tedarikçiler" className="flush">
        <table className="t stack">
          <thead>
            <tr>
              <th>Toptancı</th>
              <th className="r">Fiyat</th>
              <th>Kalite</th>
              <th>Güvenilirlik</th>
              <th className="r">Teslim</th>
              <th>Tazelik</th>
              <th>İlişki / indirim</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {sups.map((sp) => {
              const rel = g.suppliers[sp.id];
              const cur = shop.supplierId === sp.id;
              const disc = rel && rel.discountUntil > g.day ? rel.discount : 0;
              return (
                <tr key={sp.id} className={cur ? 'sel' : ''}>
                  <td>
                    <b>{sp.name}</b> {cur && <Tag tone="good">Mevcut</Tag>} {sp.requires === 'multi' && <Tag>3+ dükkan</Tag>}
                    <div className="small muted">
                      {sp.contact} · {sp.desc}
                    </div>
                  </td>
                  <td className="r">x{sp.priceMult.toFixed(2)}</td>
                  <td>
                    <Stars n={sp.quality} />
                  </td>
                  <td>
                    <Dots n={Math.round((sp.reliability - 0.7) * 16)} />
                  </td>
                  <td className="r">{sp.lead} gün</td>
                  <td>{sp.freshness < 0.9 ? <Tag tone="good">Çok taze</Tag> : sp.freshness > 1.2 ? <Tag tone="bad">Çabuk bozulur</Tag> : <Tag>Normal</Tag>}</td>
                  <td>
                    {rel ? (
                      <>
                        <Bar value={rel.relation} small tone="auto" />
                        <span className="small">{disc ? <span className={disc > 0 ? 'good' : 'bad'}>{disc > 0 ? '-' : '+'}%{Math.abs(disc * 100).toFixed(1)} ({rel.discountUntil - g.day}g)</span> : <span className="muted">indirim yok</span>}</span>
                      </>
                    ) : (
                      <span className="muted small">Henüz çalışmadın</span>
                    )}
                  </td>
                  <td>
                    <div className="row" style={{ gap: 4 }}>
                      {!cur && (
                        <Btn small onClick={() => act((s) => A.setSupplier(s, shop.id, sp.id))}>
                          Bu toptancıya geç
                        </Btn>
                      )}
                      <Btn small kind="primary" onClick={() => startNego(sp.id)}>
                        Pazarlık
                      </Btn>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Panel>
      <div className="grid g2">
        <Panel title="Sipariş düzeni">
          <div className="setting">
            <div className="sl">
              Otomatik sipariş<small>Stok azalınca tedarikçiden kendiliğinden sipariş verilir.</small>
            </div>
            <div className="pill-group">
              <button className={shop.autoOrder ? 'on' : ''} onClick={() => act((s) => A.setShopSetting(s, shop.id, 'autoOrder', true), true)}>
                Açık
              </button>
              <button className={!shop.autoOrder ? 'on' : ''} onClick={() => act((s) => A.setShopSetting(s, shop.id, 'autoOrder', false), true)}>
                Kapalı
              </button>
            </div>
          </div>
          <div className="setting">
            <div className="sl">
              Stok politikası<small>Bol stok: raf boş kalmaz ama bozulma ve bağlanan para artar.</small>
            </div>
            <div className="pill-group">
              {['Az', 'Normal', 'Bol'].map((l, i) => (
                <button key={l} className={shop.stockPolicy === i ? 'on' : ''} onClick={() => act((s) => A.setShopSetting(s, shop.id, 'stockPolicy', i as 0 | 1 | 2), true)}>
                  {l}
                </button>
              ))}
            </div>
          </div>
          <div className="setting">
            <div className="sl">
              Acil sipariş<small>%15 pahalı, yarın sabah gelir.</small>
            </div>
            <Btn small onClick={() => act((s) => A.expressOrder(s, shop.id))}>
              Acil sipariş ver
            </Btn>
          </div>
        </Panel>
        <Panel fold="yoldaki" title={`Yoldaki siparişler (${shop.orders.length})`}>
          {!shop.orders.length && <div className="muted">Bekleyen sipariş yok.</div>}
          {shop.orders.map((o) => (
            <div key={o.id} className="kv">
              <span>
                {SUPPLIER_MAP[o.supplierId]?.name} {o.delayed && <Tag tone="warn">gecikmeli</Tag>}
              </span>
              <b>
                {fmtTL(Object.values(o.items).reduce((a, it) => a + it.qty * it.unitCost, 0))} · {o.arriveDay - g.day <= 0 ? 'bugün' : `${o.arriveDay - g.day} gün`}
              </b>
            </div>
          ))}
        </Panel>
      </div>
      {nego && (
        <Modal title={`Pazarlık: ${SUPPLIER_MAP[nego.supId].name}`} onClose={() => setNego(null)}>
          <div className="chat">
            {nego.lines.map((l, i) => (
              <div key={i} className={`msg ${l.who === 'sen' ? 'sen' : 'o'}`}>
                {l.who === 'o' && <b>{SUPPLIER_MAP[nego.supId].contact}: </b>}
                {l.text}
              </div>
            ))}
          </div>
          <div className="row between" style={{ margin: '10px 0' }}>
            <span>
              Masadaki indirim: <b className="good">%{(nego.discount * 100).toFixed(1)}</b>
            </span>
            <span className="muted small">Sabır: {'●'.repeat(Math.max(0, nego.patience))}</span>
          </div>
          {!nego.done ? (
            <div className="choices">
              {A.TACTICS.map((t) => {
                const said = A.ONCE_TACTICS.includes(t.id) && (nego.used?.[t.id] ?? 0) > 0;
                return (
                  <button key={t.id} className="choice" disabled={said} onClick={() => tactic(t.id)}>
                    {stripEmoji(t.label)}
                    <small>{said ? 'Bunu konuştunuz.' : t.hint}</small>
                  </button>
                );
              })}
            </div>
          ) : (
            <Btn kind="primary" onClick={() => setNego(null)}>
              Tamam
            </Btn>
          )}
        </Modal>
      )}
    </div>
  );
}

// ======================= PERSONEL =======================
function StaffTab({ g, shop }: { g: GameState; shop: Shop }) {
  const act = useAct();
  const ask = useAsk();
  const [hire, setHire] = useState<string | null>(null);
  const [wage, setWage] = useState(0);
  const [insured, setInsured] = useState(true);
  const [role, setRole] = useState<StaffRole>('personel');
  const [level, setLevel] = useState<0 | 1 | 2 | 3>(1);
  const maxStaff = [4, 8, 16][shop.tier];
  const roles = rolesAvailable(g, shop);
  const cand = shop.candidates.find((c) => c.id === hire);
  const wageTotal = shop.staff.reduce((a, s) => a + staffCost(s), 0);
  // kalabalık ekipte telefonda her çalışan kocaman kart oluyordu: özet satır, dokununca ayrıntı
  const [openSt, setOpenSt] = useState<string | null>(null);
  const compact = shop.staff.length > 3;
  return (
    <div className="col" style={{ gap: 14 }}>
      <StaffingNote g={g} shop={shop} />
      <Panel title={`Çalışanlar (${shop.staff.length}/${maxStaff})`} right={<span className="small muted">Aylık maaş yükü {fmtTL(wageTotal)} · Asgari ücret {fmtTL(g.econ.minWage)}</span>} className="flush">
        <table className="t stack">
          <thead>
            <tr>
              <th>Ad</th>
              <th>Görev</th>
              <th>Yetenek</th>
              <th>Moral</th>
              <th className="r">Maaş</th>
              <th>SGK</th>
              <th>Durum</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {shop.staff.map((st) => {
              const exp = expectedWage(g, st.role, st.skill, shop.cityId);
              return (
                <tr key={st.id} className={compact && openSt !== st.id ? 'mini' : undefined}>
                  <td>
                    <div className="row between">
                      <b>{st.name}</b>
                      {compact && (
                        <button type="button" className="link st-more" onClick={() => setOpenSt(openSt === st.id ? null : st.id)}>
                          {openSt === st.id ? 'Kapat' : 'Yönet'}
                        </button>
                      )}
                    </div>
                    <div className="small muted">
                      {st.age} yaş · {st.trait} · {Math.floor((g.day - st.hiredDay) / 30)} aydır burada
                      {compact && openSt !== st.id && st.sickUntil > g.day && <Tag tone="bad">Hasta</Tag>}
                      {compact && openSt !== st.id && st.trainingUntil > g.day && <Tag tone="info">Kursta</Tag>}
                      {compact && openSt !== st.id && !st.insured && <Tag tone="bad">Sigortasız</Tag>}
                    </div>
                  </td>
                  <td>
                    {roleName(st.role, shop.lineId)}
                    {st.student && <Tag>öğrenci</Tag>}
                  </td>
                  <td>
                    <Stars n={st.skill} />
                  </td>
                  <td style={{ minWidth: 90 }}>
                    <Bar value={st.morale} tone="auto" small />
                  </td>
                  <td className="r">
                    {fmtTL(staffCost(st))}
                    <div className={`small ${st.wage < exp * 0.95 ? 'warn' : 'muted'}`}>piyasa {fmtTL(exp)}</div>
                  </td>
                  <td>
                    <Btn small kind={st.insured ? 'good' : 'danger'} onClick={() => act((s) => A.toggleInsured(s, shop.id, st.id))} title="Sigortasız çalıştırmak %20 ucuz ama SGK denetiminde ağır ceza.">
                      {st.insured ? 'Sigortalı' : 'Sigortasız!'}
                    </Btn>
                  </td>
                  <td>{st.sickUntil > g.day ? <Tag tone="bad">Hasta</Tag> : st.trainingUntil > g.day ? <Tag tone="info">Kursta</Tag> : <Tag tone="good">İşte</Tag>}</td>
                  <td>
                    <div className="row" style={{ gap: 4 }}>
                      <Btn small onClick={() => act((s) => A.giveRaise(s, shop.id, st.id, 0.1))}>
                        +%10 zam
                      </Btn>
                      <Btn small disabled={st.skill >= 5} onClick={() => act((s) => A.trainStaff(s, shop.id, st.id))}>
                        Kurs
                      </Btn>
                      <Btn small kind="danger" onClick={() => ask(`${st.name} işten çıkarılsın mı? Kıdem tazminatı: ${fmtTL(severance(g, st))}`, () => act((s) => A.fire(s, shop.id, st.id)))}>
                        İşten çıkar
                      </Btn>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!shop.staff.length && <div className="empty" style={{ margin: 12 }}>Hiç çalışanın yok. {g.owner.shopId === shop.id ? 'Tezgaha sen bakıyorsun.' : 'Dükkanda kimse olmadığı için açılamıyor!'}</div>}
      </Panel>
      <div className="col" style={{ gap: 14 }}>
        <Panel title={`Adaylar (${shop.candidates.length})`} right={<span className="small muted">Kapıya gelenler her hafta yenilenir</span>}>
          {!shop.candidates.length && <div className="muted">Şu an aday yok.</div>}
          <div className="col">
            {shop.candidates.map((c) => (
              <div key={c.id} className="card" style={{ cursor: 'default' }}>
                <div className="row between">
                  <b>
                    {c.name} <span className="muted small">({c.age})</span>
                  </b>
                  <Stars n={c.skill} />
                </div>
                <div className="small muted">
                  {roleName(c.role, shop.lineId)} · {c.expYears} yıl tecrübe · {c.prevJob} · {c.trait} · Referans: <b className={c.ref === 'Güçlü' ? 'good' : c.ref === 'Zayıf' ? 'bad' : ''}>{c.ref}</b>
                  {c.student ? ' · öğrenci' : ''}
                </div>
                <div className="row between">
                  <span>
                    İstediği maaş: <b>{fmtTL(c.wage)}</b>
                  </span>
                  <Btn
                    small
                    kind="primary"
                    disabled={shop.staff.length >= maxStaff}
                    onClick={() => {
                      setHire(c.id);
                      setWage(c.wage);
                      setInsured(true);
                    }}
                  >
                    İşe al
                  </Btn>
                </div>
              </div>
            ))}
          </div>
        </Panel>
        <details className="more hire-more">
          <summary>Daha iyi bir aday mı arıyorsun? İş ilanı ver</summary>
          <Panel fold title="İş ilanı ver">
            <div className="col">
              <div className="field">
                <label>Pozisyon</label>
                <div className="pill-group" style={{ flexWrap: 'wrap' }}>
                  {roles.map((r) => (
                    <button key={r} className={role === r ? 'on' : ''} onClick={() => setRole(r)} title={ROLE_INFO[r].desc}>
                      {roleName(r, shop.lineId)}
                    </button>
                  ))}
                </div>
                <Help>{ROLE_INFO[role].desc} {shop.tier === 0 && 'Güvenlik, temizlik ve müdür gibi pozisyonlar dükkan büyüyünce açılır.'}</Help>
              </div>
              <div className="field">
                <label>Maaş teklifi seviyesi</label>
                <div className="pill-group">
                  {['Asgari', 'İyi', 'Çok iyi', 'Sektör üstü'].map((l, i) => (
                    <button key={l} className={level === i ? 'on' : ''} onClick={() => setLevel(i as 0 | 1 | 2 | 3)}>
                      {l}
                    </button>
                  ))}
                </div>
                <Help>İyi maaş teklif edersen daha yetenekli adaylar başvurur. İlan ücreti {fmtTL(1500 * g.econ.priceIndex + level * 2500 * g.econ.priceIndex)}.</Help>
              </div>
              <Btn kind="primary" onClick={() => act((s) => A.jobAd(s, shop.id, role, level))}>
                İlanı yayınla
              </Btn>
            </div>
          </Panel>
        </details>
      </div>
      {cand && (
        <Modal title={`${cand.name} ile görüşme`} onClose={() => setHire(null)}>
          <div className="col">
            <div>
              {roleName(cand.role, shop.lineId)}, {cand.age} yaşında, {cand.expYears} yıl tecrübe. “{cand.prevJob}”. İstediği: <b>{fmtTL(cand.wage)}</b>
            </div>
            <div className="field">
              <label>Teklif ettiğin maaş</label>
              <div className="slider">
                <input type="range" min={Math.round(cand.wage * 0.7)} max={Math.round(cand.wage * 1.4)} step={500} value={wage} onChange={(e) => setWage(Number(e.target.value))} />
                <b className="mono">{fmtTL(wage)}</b>
              </div>
              <Help>İstediğinin altında teklif reddedilebilir. Üstünde teklif ilk günden moralini yükseltir.</Help>
            </div>
            <div className="setting">
              <div className="sl">
                Sigorta (SGK)<small>Sigortasız çalıştırmak maliyeti %20 düşürür ama yakalanırsan kişi başı ağır ceza + geriye dönük prim. İş kazasında felaket.</small>
              </div>
              <div className="pill-group">
                <button className={insured ? 'on' : ''} onClick={() => setInsured(true)}>
                  Sigortalı
                </button>
                <button className={!insured ? 'on' : ''} onClick={() => setInsured(false)}>
                  Sigortasız
                </button>
              </div>
            </div>
            <Btn
              kind="primary"
              onClick={() => {
                act((s) => A.hire(s, shop.id, cand.id, wage, insured));
                setHire(null);
              }}
            >
              Teklif et
            </Btn>
          </div>
        </Modal>
      )}
    </div>
  );
}

// ======================= GÖRÜNÜM =======================
function Look({ g, shop }: { g: GameState; shop: Shop }) {
  const act = useAct();
  const line = getLine(shop.lineId);
  const nb = getNb(shop.nbId);
  const addons = ADDONS.filter((a) => !a.lines || a.lines.includes(shop.lineId));
  const conceptOk = M.conceptReady(g, shop);
  return (
    <div className="col" style={{ gap: 14 }}>
      {g.day - shop.openedDay >= 180 && (
        <Panel fold title="Konsept yenileme">
          <div className="col">
            <div className="small">
              Yıllar geçtikçe dükkan eskir, mahalle sana alışır, yenilik bekler. {isServiceLine(shop.lineId) ? 'Dekoru, hizmet listesini ve tabelayı' : 'Menüyü, vitrini ve tabelayı'} tazele: 4 gün kapalı kalırsın, sonra bir ay yeniden açılış kalabalığı olur. Bilinirlik ve itibar artar.
            </div>
            <div className="row between">
              <span className="small muted">{conceptOk ? 'Yenileme yapılabilir.' : 'Son yenilemeden beri en az 10 ay geçmeli.'}</span>
              <Btn small kind="primary" disabled={!conceptOk || g.cash < M.conceptCost(g, shop)} onClick={() => act((s) => M.refreshConcept(s, shop.id))}>
                Konsepti yenile ({fmtTL(M.conceptCost(g, shop))})
              </Btn>
            </div>
          </div>
        </Panel>
      )}
      <div className="grid g2">
        <Panel fold={shop.decor.condition >= 45} title="Dekorasyon">
          <div className="col">
            <div className="row between">
              <span>
                Mevcut tarz: <b>{DECOR_MAP[shop.decor.style].name}</b>
              </span>
              <Btn small disabled={shop.decor.condition > 97} onClick={() => act((s) => A.maintainDecor(s, shop.id))}>
                Boya-badana ({fmtTL(A.maintainCost(g, shop))})
              </Btn>
            </div>
            <Bar value={shop.decor.condition} tone="auto" label={<><span>Bakım durumu</span><span>{Math.round(shop.decor.condition)}%</span></>} />
            {shop.graffiti?.kind === 'tag' && (
              <div className="row between" style={{ boxShadow: 'inset 3px 0 0 var(--bad)', paddingLeft: 8 }}>
                <span className="small">
                  <b className="bad">Kepenkte sprey boya var.</b> Müşteri bakımsız dükkan sanıyor (talep -%{Math.round(3 * Math.min(3, shop.graffiti.n))}); bırakırsan yenisi gelir.
                </span>
                <Btn small kind="primary" disabled={g.cash < cleanGraffitiCost(g, shop)} onClick={() => act((s) => cleanGraffiti(s, shop.id))}>
                  Temizlet ({fmtTL(cleanGraffitiCost(g, shop))})
                </Btn>
              </div>
            )}
            {shop.graffiti?.kind === 'mural' && <span className="small good">Kepengin üstünde sanatçının yaptığı renkli bir resim var: yoldan geçenler durup bakıyor, karalayan da çıkmıyor.</span>}
            <div className="cards" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))' }}>
              {DECOR_STYLES.map((d) => {
                const fit = d.appeal[nb.pp - 1];
                return (
                  <div key={d.id} className={`card ${shop.decor.style === d.id ? 'on' : ''}`} style={{ cursor: 'default' }}>
                    <div className="row" style={{ gap: 3 }}>
                      {[d.palette.wall, d.palette.awning, d.palette.awning2, d.palette.sign].map((c, i) => (
                        <span key={i} style={{ width: 14, height: 14, borderRadius: 3, background: c }} />
                      ))}
                    </div>
                    <b>{d.name}</b>
                    <span className={`small ${fit >= 1.05 ? 'good' : fit <= 0.9 ? 'bad' : 'muted'}`}>Bu semte uyum: %{Math.round(fit * 100)}</span>
                    {shop.decor.style !== d.id && (
                      <Btn small onClick={() => act((s) => A.restyle(s, shop.id, d.id))}>
                        Yenile ({fmtTL(A.restyleCost(g, shop, d.id))})
                      </Btn>
                    )}
                  </div>
                );
              })}
            </div>
            <Help>Dekor bu iş kolunda {line.decorImportance >= 1 ? 'çok önemli' : line.decorImportance >= 0.7 ? 'orta önemde' : 'az önemli'}. Yenileme 5 gün kapalı kalmayı gerektirir.</Help>
          </div>
        </Panel>
        <Panel fold title="Tabela">
          <SignEditor g={g} shop={shop} />
          <div className="cards" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', marginTop: 10 }}>
            {SIGNS.map((sg) => {
              const fit = sg.appeal[nb.pp - 1];
              return (
                <div key={sg.id} className={`card ${shop.sign === sg.id ? 'on' : ''}`} style={{ cursor: 'default' }}>
                  <b>{sg.name}</b>
                  <p>{sg.desc}</p>
                  <span className="small muted">
                    Bilinirlik +{Math.round(sg.aw * 100)} · Semte uyum %{Math.round(fit * 100)}
                  </span>
                  {shop.sign !== sg.id && (
                    <Btn small onClick={() => act((s) => A.setSign(s, shop.id, sg.id))}>
                      As ({fmtTL(A.signCost(g, shop, sg.id))})
                    </Btn>
                  )}
                </div>
              );
            })}
          </div>
        </Panel>
      </div>
      <div className="grid g2">
        <Panel title={`Ekipman: ${line.equipment}`}>
          <div className="col">
            <Bar value={shop.equipment.condition} tone="auto" label={<><span>Durum</span><span>{Math.round(shop.equipment.condition)}%</span></>} />
            <div className="kv">
              <span>Model</span>
              <b>{['Standart', 'Profesyonel', 'Endüstriyel'][shop.equipment.level]}</b>
            </div>
            {shop.equipment.broken && <div className="alert bad">Arızalı! Kapasite düştü, ürünler hızlı bozuluyor.</div>}
            <div className="row">
              <Btn onClick={() => act((s) => A.repairEquipment(s, shop.id))} disabled={shop.equipment.condition > 97 && !shop.equipment.broken}>
                Bakım/tamir ({fmtTL(A.repairCost(g, shop))})
              </Btn>
              <Btn kind="primary" disabled={shop.equipment.level >= 2} onClick={() => act((s) => A.upgradeEquipment(s, shop.id))}>
                Yenile ({fmtTL(A.equipmentUpgradeCost(g, shop))})
              </Btn>
            </div>
            <Help>Bakımsız ekipman bozulur: tamir masrafı, kapasite kaybı, bozulan mal. Yeni model daha yavaş yıpranır.</Help>
          </div>
        </Panel>
        <Panel fold title="Eklentiler & güvenlik" className="flush">
          <table className="t stack">
            <tbody>
              {addons.map((a) => {
                const has = shop.addons.includes(a.id);
                return (
                  <tr key={a.id}>
                    <td>
                      <b>{a.name}</b>
                      <div className="small muted">{a.desc}</div>
                    </td>
                    <td className="r small">
                      {a.cost ? fmtTL(a.cost * g.econ.priceIndex * (1 + shop.tier * 0.5)) : '—'}
                      {a.monthly ? <div className="muted">+{fmtTL(a.monthly * g.econ.priceIndex)}/ay</div> : null}
                    </td>
                    <td>
                      {has ? (
                        <Btn small kind="good" onClick={() => act((s) => A.removeAddon(s, shop.id, a.id))}>
                          ✓ Var (kaldır)
                        </Btn>
                      ) : (
                        <Btn small onClick={() => act((s) => A.buyAddon(s, shop.id, a.id))}>
                          Satın al
                        </Btn>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Panel>
      </div>
    </div>
  );
}

function SignEditor({ g, shop }: { g: GameState; shop: Shop }) {
  const act = useAct();
  const [font, setFont] = useState(shop.signFont || 'normal');
  const [fg, setFg] = useState(shop.signFg || '');
  const [bg, setBg] = useState(shop.signBg || '');
  const changed = font !== (shop.signFont || 'normal') || fg !== (shop.signFg || '') || bg !== (shop.signBg || '');
  const preview = { ...shop, signFont: font, signFg: fg, signBg: bg };
  return (
    <div className="col" style={{ gap: 8 }}>
      <div className="scene-wrap">
        <ShopCanvas g={g} shop={preview} />
      </div>
      <SignStyle font={font} setFont={setFont} fg={fg} setFg={setFg} bg={bg} setBg={setBg} />
      <Btn small kind="primary" disabled={!changed} onClick={() => act((s) => A.setSignStyle(s, shop.id, font, fg, bg))}>
        Tabelayı yeniden boyat ({fmtTL(5000 * g.econ.priceIndex * (1 + shop.tier * 0.6))})
      </Btn>
    </div>
  );
}

// ======================= MAHALLE =======================
function Area({ g, shop }: { g: GameState; shop: Shop }) {
  const act = useAct();
  const nb = getNb(shop.nbId);
  const rivals = rivalsOf(g, shop);
  const myA = attractiveness(g, shop).A;
  const sibs = siblingsOf(g, shop);
  const total = myA + rivals.reduce((a, c) => a + competitorAttract(g, c), 0) + sibs.reduce((a, s) => a + attractiveness(g, s).A, 0) + OUTSIDE;
  const seg = segments(nb, dayCtx(g.day));
  const traits = traitsOf(g, shop.nbId);
  return (
    <div className="col" style={{ gap: 14 }}>
      {traits.length > 0 && (
        <Panel fold title="Semtin karakteri">
          <div className="col" style={{ gap: 8 }}>
            {traits.map((t) => (
              <div key={t.id} className="trait">
                <b>{t.name}</b>
                <span>{t.desc}</span>
              </div>
            ))}
            <div className="small muted">Her semtin karakteri farklıdır. Yeni bir semtte dükkan açınca orada başka hikâyelerle karşılaşırsın.</div>
          </div>
        </Panel>
      )}
      {castOf(g, shop.nbId).length > 0 && (
        <Panel fold title="Mahallenin tanıdık yüzleri">
          <div className="col" style={{ gap: 6 }}>
            {castOf(g, shop.nbId).map((m) => (
              <div key={m.role} className="cast-row">
                <div>
                  <b>{m.name}</b>
                  <span>{CAST_INFO[m.role].title} · {CAST_INFO[m.role].desc}</span>
                </div>
                <span className={`cast-rel ${m.rel >= 58 ? 'good' : m.rel < 40 ? 'bad' : ''}`}>{relWord(m.rel)}</span>
              </div>
            ))}
            <div className="small muted">Onlarla aran zamanla değişir. Arası iyi olanlar sana müşteri, iş ve iyilik getirir.</div>
          </div>
        </Panel>
      )}
      <div className="grid g2">
        <Panel fold="semt" title={nb.district && nb.district !== nb.name ? `${nb.name} (${nb.district})` : nb.name}>
          <div className="col">
            <p className="muted" style={{ margin: 0 }}>
              {nb.note}
            </p>
            <div className="grid g2">
              <div className="kv">
                <span>Alım gücü</span>
                <Dots n={nb.pp} />
              </div>
              <div className="kv">
                <span>Yaya yoğunluğu</span>
                <Dots n={nb.traffic} />
              </div>
              <div className="kv">
                <span>Hırsızlık</span>
                <Dots n={nb.crime} tone="bad" />
              </div>
              <div className="kv">
                <span>Prestij</span>
                <Dots n={nb.prestige} />
              </div>
              <div className="kv">
                <span>Su baskını riski</span>
                <Dots n={nb.flood} max={3} tone="bad" />
              </div>
              <div className="kv">
                <span>Kentsel dönüşüm</span>
                <Dots n={nb.renewal} max={3} tone="bad" />
              </div>
            </div>
            <b>Müşteri profili (bugün)</b>
            <SegmentBar nbId={nb.id} />
          </div>
        </Panel>
        <Panel title="Komşu esnaf" right={<span className="small muted">Ort. ilişki {Math.round(neighborAvg(shop))}</span>}>
          <div className="col">
            {shop.neighbors.map((n) => (
              <div key={n.id} className="card" style={{ cursor: 'default' }}>
                <div className="row between">
                  <b>
                    {n.name} <span className="muted small">· {n.trade} ({n.side === 'sol' ? 'solda' : n.side === 'sag' ? 'sağda' : 'karşıda'})</span>
                  </b>
                  <span className="small">{Math.round(n.relation)}/100</span>
                </div>
                <Bar value={n.relation} tone="auto" small />
                <div className="row" style={{ gap: 4 }}>
                  {A.NEIGHBOR_ACTIONS.map((a) => (
                    <Btn key={a.id} small disabled={g.day - n.lastAction < 7 || (a.needOwner && g.owner.shopId !== shop.id)} onClick={() => act((s) => A.neighborAction(s, shop.id, n.id, a.id))}>
                      {a.label}
                    </Btn>
                  ))}
                </div>
              </div>
            ))}
            <Help>İyi komşuluk: bilinirlik hızlı artar, hırsızlıkta göz kulak olurlar, zor günde yardıma gelirler.</Help>
          </div>
        </Panel>
      </div>
      <Panel title={`Rakipler (${rivals.length})`} className="flush" right={<span className="small muted">Senin payın: %{Math.round((myA / total) * 100)}</span>}>
        <table className="t stack">
          <thead>
            <tr>
              <th>Rakip</th>
              <th>Pazar payı</th>
              <th className="r">Fiyat</th>
              <th>Kalite</th>
              <th>İtibar</th>
              <th>Durum</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            <tr className="sel">
              <td>
                <b>{shop.name} (sen)</b>
              </td>
              <td style={{ minWidth: 120 }}>
                <Bar value={(myA / total) * 100} tone="good" small /> %{Math.round((myA / total) * 100)}
              </td>
              <td className="r">%{Math.round(shopMix(g, shop).price * 100)}</td>
              <td>
                <Stars n={shopMix(g, shop).quality} />
              </td>
              <td>{Math.round(shop.reputation)}</td>
              <td></td>
              <td></td>
            </tr>
            {sibs.map((s) => (
              <tr key={s.id}>
                <td>
                  {s.name} <Tag tone="info">senin</Tag>
                </td>
                <td>%{Math.round((attractiveness(g, s).A / total) * 100)}</td>
                <td colSpan={5} className="small muted">
                  Kendi dükkanın: müşteriyi paylaşıyorsunuz.
                </td>
              </tr>
            ))}
            {rivals.map((c) => {
              const sh = competitorAttract(g, c) / total;
              return (
                <tr key={c.id}>
                  <td>
                    <b>{c.name}</b> {c.isChain && <Tag tone="bad">Zincir</Tag>}
                    {c.campaignUntil > g.day && <Tag tone="warn">Kampanyada</Tag>}
                    {!!c.pactUntil && c.pactUntil > g.day && <Tag tone="info">Anlaşmalı · {c.pactUntil - g.day} gün</Tag>}
                    {c.owner && (
                      <div className="small muted">
                        {c.owner}
                        {c.met && c.persona ? ` · ${PERSONA[c.persona].name}` : ' · henüz tanışmadınız'}
                        {c.met && <span className={(c.rel ?? 50) >= 60 ? 'good' : (c.rel ?? 50) < 35 ? 'bad' : ''}> · arası {(c.rel ?? 50) >= 70 ? 'çok iyi' : (c.rel ?? 50) >= 55 ? 'iyi' : (c.rel ?? 50) >= 35 ? 'mesafeli' : 'kötü'}</span>}
                      </div>
                    )}
                  </td>
                  <td style={{ minWidth: 120 }}>
                    <Bar value={sh * 100} tone="bad" small /> %{Math.round(sh * 100)}
                  </td>
                  <td className="r">{c.inspected ? `%${Math.round(c.priceLevel * 100)}` : '?'}</td>
                  <td>{c.inspected ? <Stars n={c.quality} /> : '?'}</td>
                  <td>{c.inspected ? Math.round(c.reputation) : '?'}</td>
                  <td>{c.health < 30 ? <Tag tone="bad">Batmak üzere</Tag> : c.health < 55 ? <Tag tone="warn">Zorlanıyor</Tag> : <Tag tone="good">Sağlam</Tag>}</td>
                  <td>
                    <div className="row" style={{ gap: 4 }}>
                      {!c.inspected && (
                        <Btn small onClick={() => act((s) => A.inspectCompetitor(s, c.id))}>
                          İncele
                        </Btn>
                      )}
                      {M.canPropose(g, c.id) && (
                        <Btn small onClick={() => act((s) => M.proposePact(s, c.id))} title="Altı ay boyunca birbirinizin fiyatını kırmazsınız. Kabul edip etmemesi kişiliğine ve aranıza bağlı.">
                          Fiyat anlaşması öner
                        </Btn>
                      )}
                      {(() => {
                        const offer = M.buyOffer(g, c.id);
                        if (!offer) return null;
                        const wait = M.buyWait(g, c.id);
                        return (
                          <span className="col" style={{ gap: 2 }}>
                            <Btn small kind="primary" disabled={wait > 0 || g.cash < offer.cost} onClick={() => act((s) => M.offerBuyout(s, c.id))}>
                              Devralmayı teklif et ({fmtTL(offer.cost)})
                            </Btn>
                            <small className="muted">{wait > 0 ? `Hayır dedi, ${wait} gün sonra tekrar sorabilirsin` : `${c.owner?.split(' ')[0] ?? 'Sahibi'} ${M.sellMood(M.sellChance(g, c.id))}`}</small>
                          </span>
                        );
                      })()}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Panel>
    </div>
  );
}

// ======================= PAZARLAMA =======================
function Marketing({ g, shop }: { g: GameState; shop: Shop }) {
  const act = useAct();
  const ask = useAsk();
  const camps = CAMPAIGNS.filter((c) => c.scope === 'shop');
  const active = shop.campaigns.filter((c) => c.until > g.day);
  return (
    <div className="col" style={{ gap: 14 }}>
      <div className="grid g2">
        <Panel title="Kampanyalar & reklam">
          {active.length > 0 && (
            <div className="row" style={{ marginBottom: 8 }}>
              {active.map((c) => (
                <Tag key={c.id} tone="info">
                  {CAMPAIGNS.find((x) => x.id === c.kind)?.name ?? (c.kind === 'karsi_indirim' ? 'Rakibe karşı indirim' : c.discount > 0 ? 'İndirim' : c.boost >= 1 ? 'Geçici ilgi artışı' : 'Geçici müşteri kaybı')} · {c.until - g.day} gün
                </Tag>
              ))}
            </div>
          )}
          <div className="col">
            {camps.map((c) => (
              <div key={c.id} className="setting">
                <div className="sl">
                  <span>
                    <b>{c.name}</b> {c.risky && <Tag tone="warn">riskli</Tag>}
                  </span>
                  <small>{c.desc}</small>
                </div>
                <Btn small disabled={shop.campaigns.some((x) => x.kind === c.id && x.until > g.day)} onClick={() => act((s) => A.startCampaign(s, c.id, shop.id))}>
                  {shop.campaigns.some((x) => x.kind === c.id && x.until > g.day) ? 'Sürüyor' : `Başlat · ${fmtTL(A.campaignCost(g, c.id, shop))}`}
                </Btn>
              </div>
            ))}
          </div>
        </Panel>
        <Panel fold title="Sosyal medya (Fotogram & TıkTık)" right={<b>{fmtNum(shop.social.followers)} takipçi</b>}>
          <div className="col">
            {(Object.keys(SOCIAL_MANAGERS) as SocialManager[]).map((k) => {
              const m = SOCIAL_MANAGERS[k];
              const on = shop.social.manager === k;
              return (
                <div key={k} className={`card ${on ? 'on' : ''}`} style={{ cursor: 'default' }}>
                  <div className="row between">
                    <b>
                      {m.name}
                    </b>
                    <span className="small muted">{m.monthly ? `${fmtTL(m.monthly * g.econ.priceIndex)}/ay` : 'Bedava'}</span>
                  </div>
                  <p>{m.desc}</p>
                  <Btn small kind={on ? 'good' : 'normal'} onClick={() => act((s) => setSocial(s, shop.id, on ? '' : k))}>
                    {on ? '✓ Aktif (durdur)' : 'Bunu seç'}
                  </Btn>
                </div>
              );
            })}
            {shop.social.lastPost && <div className="alert info">Son paylaşım: {shop.social.lastPost}</div>}
          </div>
        </Panel>
      </div>
      <div className="grid g2">
        <Panel fold={!(shop.reviewCount >= 5 && shop.rating < 3.5)} title="Müşteri yorumları" right={<span><Stars n={shop.rating} /> <b>{shop.rating.toFixed(1)}</b> <span className="muted small">({shop.reviewCount})</span></span>}>
          <div className="row" style={{ marginBottom: 8 }}>
            <Btn small onClick={() => act((s) => reviewIncentive(s, shop.id))} disabled={shop.reviewBoostUntil > g.day}>
              “Yorum yapana ikram” ({fmtTL(4000 * g.econ.priceIndex)})
            </Btn>
            <Btn small kind="danger" onClick={() => ask('Sahte yorum satın almak platform kurallarına aykırı. Yakalanırsan puanın çöker. Emin misin?', () => act((s) => buyFakeReviews(s, shop.id)))}>
              Sahte yorum satın al
            </Btn>
          </div>
          <div className="feed" style={{ maxHeight: 340 }}>
            {!shop.reviews.length && <div className="muted">Henüz yorum yok. Müşteri geldikçe yorumlar düşer.</div>}
            {shop.reviews.map((r) => (
              <div key={r.id} className="feed-i" style={{ alignItems: 'flex-start' }}>
                <span className="fd">
                  <Stars n={r.stars} />
                  <br />
                  {fmtDate(r.day)}
                </span>
                <span style={{ flex: 1 }}>
                  <b>{r.author}</b> {r.text}
                  {r.replied && <div className="small good">↳ İşletme cevap verdi</div>}
                </span>
                {!r.replied && (
                  <Btn small onClick={() => act((s) => replyReview(s, shop.id, r.id))}>
                    Cevapla
                  </Btn>
                )}
              </div>
            ))}
          </div>
        </Panel>
        <Panel fold title="Paket servis & online platformlar">
          <div className="col">
            {PLATFORMS.filter((p) => p.lines.includes(shop.lineId)).map((p) => {
              const on = shop.platforms.includes(p.id);
              const why = platformEligibility(g, shop, p);
              return (
                <div key={p.id} className={`card ${on ? 'on' : ''}`} style={{ cursor: 'default' }}>
                  <div className="row between">
                    <b>
                      {p.name}
                    </b>
                    <span className="small muted">
                      Komisyon %{Math.round(p.commission * 100)} · {fmtTL(p.monthly * g.econ.priceIndex)}/ay
                    </span>
                  </div>
                  <p>{p.desc}</p>
                  {on ? (
                    <Btn small kind="good" onClick={() => act((s) => leavePlatform(s, shop.id, p.id))}>
                      ✓ Üyesin (ayrıl)
                    </Btn>
                  ) : (
                    <Btn small disabled={!!why} onClick={() => act((s) => joinPlatform(s, shop.id, p.id))}>
                      Üye ol ({fmtTL(p.setup * g.econ.priceIndex)})
                    </Btn>
                  )}
                  {!on && why && <span className="small warn">{why}</span>}
                </div>
              );
            })}
            {!PLATFORMS.some((p) => p.lines.includes(shop.lineId)) && <div className="muted">Bu iş kolu için platform yok.</div>}
            <Help>Yağmurlu, karlı günlerde ve salgında paket siparişler artar. Puanın düşükse platform seni öne çıkarmaz.</Help>
          </div>
        </Panel>
      </div>
    </div>
  );
}

// ======================= TOPTAN =======================
function Wholesale({ g, shop }: { g: GameState; shop: Shop }) {
  const act = useAct();
  const d = B2B[shop.lineId];
  if (!d) return null;
  const avail = b2bAvailable(g, shop);
  const monthly = shop.b2b.contracts.reduce((a, c) => a + c.value * g.econ.priceIndex, 0);
  return (
    <div className="col" style={{ gap: 14 }}>
      <Panel title={d.label}>
        {!avail ? (
          <div className="alert">Toptan dağıtım için dükkanın en az “{getLine(shop.lineId).tiers[d.minTier].name}” olmalı.</div>
        ) : (
          <div className="col">
            <p className="muted" style={{ margin: 0 }}>
              Dağıtım aracı al, işletmelere {d.verb} satacak sözleşmeler yap. Her araç {VAN_PER} müşteriye yetişir. Brüt marj ~%{Math.round((1 - d.cost) * 100)}; araç ve şoför gideri ayrıca.
            </p>
            <div className="grid g4">
              <Stat label="Araç" value={shop.b2b.vans} sub={`${fmtTL(vanMonthly(g))}/ay (şoför+yakıt)`} />
              <Stat label="Sözleşme" value={`${shop.b2b.contracts.length}/${shop.b2b.vans * VAN_PER}`} />
              <Stat label="Aylık toptan ciro" value={fmtTL(monthly)} />
              <Stat label="Tahmini aylık net" value={<Money v={monthly * (1 - d.cost) - shop.b2b.vans * vanMonthly(g)} />} />
            </div>
            <div className="row">
              <Btn kind="primary" onClick={() => act((s) => buyVan(s, shop.id))}>
                Araç al ({fmtTL(vanCost(g))})
              </Btn>
              <Btn disabled={!shop.b2b.vans} onClick={() => act((s) => sellVan(s, shop.id))}>
                Araç sat
              </Btn>
            </div>
          </div>
        )}
      </Panel>
      {avail && (
        <div className="grid g2">
          <Panel title="Sözleşmeler" className="flush">
            <table className="t stack">
              <tbody>
                {shop.b2b.contracts.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <b>{c.client}</b>
                      <div className="small muted">{fmtDate(c.since)}'den beri · ödeme riski {c.risk < 0.08 ? 'düşük' : c.risk < 0.15 ? 'orta' : 'yüksek'}</div>
                    </td>
                    <td className="r">{fmtTL(c.value * g.econ.priceIndex)}/ay</td>
                    <td>
                      <Btn small kind="danger" onClick={() => act((s) => cancelB2B(s, shop.id, c.id))}>
                        Bitir
                      </Btn>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!shop.b2b.contracts.length && <div className="empty" style={{ margin: 12 }}>Henüz sözleşmen yok.</div>}
          </Panel>
          <Panel title="Gelen teklifler" right={<span className="small muted">Her ay yenilenir</span>}>
            {!shop.b2b.offers.length && <div className="muted">{shop.b2b.vans ? 'Şu an teklif yok, gelecek ay yenileri gelir.' : 'Teklif almak için önce bir dağıtım aracı al.'}</div>}
            <div className="col">
              {shop.b2b.offers.map((o) => (
                <div key={o.id} className="setting">
                  <div className="sl">
                    <b>{o.client}</b>
                    <small>
                      Aylık {fmtTL(o.value * g.econ.priceIndex)} · ödeme riski {o.risk < 0.08 ? 'düşük' : o.risk < 0.15 ? 'orta' : 'yüksek'}
                    </small>
                  </div>
                  <Btn small kind="primary" disabled={shop.b2b.contracts.length >= shop.b2b.vans * VAN_PER} onClick={() => act((s) => acceptB2B(s, shop.id, o.id))}>
                    İmzala
                  </Btn>
                </div>
              ))}
            </div>
          </Panel>
        </div>
      )}
    </div>
  );
}

// ======================= EVRAK =======================
function Docs({ g, shop }: { g: GameState; shop: Shop }) {
  const act = useAct();
  const items = complianceFor(g, shop);
  // danışman "evrak eksik" deyince sayfa ilk eksik satıra kayar
  const firstMissing = items.find((c) => !isCompliant(g, shop, c.id))?.id;
  return (
    <Panel title="Evrak, ruhsat ve yasal yükümlülükler" className="flush">
      <table className="t stack">
        <thead>
          <tr>
            <th>Belge / hizmet</th>
            <th>Durum</th>
            <th className="r">Bedel</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {items.map((c) => {
            const ok = isCompliant(g, shop, c.id);
            const until = shop.compliance[c.id] ?? shop.openedDay + 365;
            return (
              <tr key={c.id} className={ok ? undefined : 'row-missing'} data-focus={c.id === firstMissing ? '' : undefined}>
                <td>
                  <b>{c.name}</b>
                  <div className="small muted">{c.desc}</div>
                </td>
                <td>{ok ? <Tag tone="good">{c.kind === 'aylik' ? (shop.compliance[c.id] === 1 ? 'Aktif' : 'Gerekmiyor') : c.id === 'ruhsat' ? 'Geçerli' : `${until - g.day} gün geçerli`}</Tag> : <Tag tone="bad">Eksik!</Tag>}</td>
                <td className="r">{c.id === 'ruhsat' ? '—' : `${fmtTL(complianceCost(g, shop, c.id))}${c.kind === 'aylik' ? '/ay' : '/yıl'}`}</td>
                <td>
                  {c.id !== 'ruhsat' && (
                    <Btn small kind={c.kind === 'aylik' && shop.compliance[c.id] === 1 ? 'good' : 'normal'} onClick={() => act((s) => renewCompliance(s, shop.id, c.id))}>
                      {c.kind === 'aylik' ? (shop.compliance[c.id] === 1 ? 'İptal et' : 'Başlat') : 'Yenile'}
                    </Btn>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <div style={{ padding: 12 }}>
        <Help>
          Denetleyenler: Zabıta, İtfaiye, İl Sağlık, Tarım ve Ticaret İl Müdürlükleri, Ölçü-Ayar, İş müfettişi, Çevre, SGK, vergi fiş kontrol ekipleri. Eksik evrak ceza demek. Rüşvet teklif etmek ise kumar. Esnaf odası üyeliği itirazlarda işe yarar.
        </Help>
      </div>
      {void COMPLIANCE_MAP}
    </Panel>
  );
}

// ======================= ÇALIŞMA SAATLERİ =======================
const fmtH = (x: number) => (Number.isInteger(x) ? String(x) : x.toFixed(1).replace('.', ','));

function staffingStatus(g: GameState, shop: Shop) {
  const st = staffing(g, shop);
  if (st.uncovered > 0.05)
    return { tone: 'bad' as const, text: `Ekip yetmiyor. Günde ${fmtH(st.uncovered)} saat dükkan eksik kadroyla açık, müşteri bekliyor ve itibar düşüyor. Bir eleman al ya da saatleri kısalt.` };
  if (st.otPerHead >= 1) return { tone: 'warn' as const, text: `Çalışan başına günde ${fmtH(st.otPerHead)} saat fazla mesai var. Mesai %50 zamlı ödenir, çalışanlar yorulur ve moral düşer.` };
  if (st.ownerHours >= 12) return { tone: 'warn' as const, text: `Günde ${fmtH(st.ownerHours)} saat dükkandasın. Bu tempo stresini artırır, bir eleman işini kolaylaştırır.` };
  return { tone: 'good' as const, text: 'Ekibin bu çalışma saatlerine yetiyor.' };
}

function StaffingNote({ g, shop }: { g: GameState; shop: Shop }) {
  const setTab = useGame((s) => s.setShopTab);
  const h = shopHours(shop);
  const stt = staffingStatus(g, shop);
  return (
    <div className={`hours-note ${stt.tone}`}>
      <Icon name="calendar" size={16} />
      <span>
        Dükkan {fmtHour(h.open)}–{fmtHour(h.close)} arası açık. {stt.text}
        {familyHelp(g, shop) > 0 && ` Açılış ayları: sen tezgahtayken ailen de yardım ediyor (${FAMILY_END - (g.day - shop.openedDay)} gün daha).`}
      </span>
      {tabOpen(g, 'ayar') && (
        <button className="link" onClick={() => setTab('ayar')}>
          Saatleri ayarla
        </button>
      )}
    </div>
  );
}

function HoursPanel({ g, shop }: { g: GameState; shop: Shop }) {
  const act = useAct();
  const h = shopHours(shop);
  const unlocked = hoursUnlocked(g);
  const st = staffing(g, shop);
  const [dO, dC] = defaultHours(shop.lineId);
  const stt = staffingStatus(g, shop);
  const set = (o: number, c: number) => act((s) => A.setShopHours(s, shop.id, o, c), true);
  const step = (label: string, value: number, minus: () => void, plus: () => void, canMinus: boolean, canPlus: boolean) => (
    <div className="hours-box">
      <span>{label}</span>
      <div className="stepper">
        <button disabled={!unlocked || !canMinus} onClick={minus} aria-label={`${label} bir saat erken`}>
          −
        </button>
        <b>{fmtHour(value)}</b>
        <button disabled={!unlocked || !canPlus} onClick={plus} aria-label={`${label} bir saat geç`}>
          +
        </button>
      </div>
    </div>
  );
  return (
    <Panel title="Çalışma saatleri">
      <div className="col" style={{ gap: 10 }}>
        <div className="hours-row">
          {step('Açılış', h.open, () => set(h.open - 1, h.close), () => set(h.open + 1, h.close), h.open > 0, h.close - h.open > 6)}
          {step('Kapanış', h.close, () => set(h.open, h.close - 1), () => set(h.open, h.close + 1), h.close - h.open > 6, h.close < 24)}
        </div>
        <div className="small muted">
          Günde {h.len} saat açık. Bu işte olağan saatler {fmtHour(dO)}–{fmtHour(dC)}.
          {lateIsNormal(shop.lineId) ? ' Gece geç saate kadar açık kalmak bu işte olağan.' : ''}
        </div>
        {!unlocked && <div className="hours-note">İlk haftalar olağan saatlerle çalışıyorsun. {HOURS_UNLOCK_DAY}. günden sonra saatleri kendin belirleyebilirsin.</div>}
        <div>
          <div className="kv">
            <span>Dükkanda aynı anda gereken kişi</span>
            <b>{st.crew}</b>
          </div>
          <div className="kv">
            <span>Günlük gereken çalışma</span>
            <b>{fmtH(st.need)} saat</b>
          </div>
          <div className="kv">
            <span>Çalışanların normal mesaisi ({st.workers} kişi)</span>
            <b>{fmtH(st.staffNormal)} saat</b>
          </div>
          <div className="kv">
            <span>Senin dükkanda geçirdiğin</span>
            <b>{fmtH(st.ownerHours)} saat</b>
          </div>
          {st.overtime > 0 && (
            <div className="kv">
              <span>Fazla mesai</span>
              <b className="bad">
                {fmtH(st.overtime)} saat/gün · ayda ~{fmtTL(st.otCostDay * 30)}
              </b>
            </div>
          )}
        </div>
        <div className={`hours-note ${stt.tone}`}>{stt.text}</div>
        {shop.addons.includes('tekel') && h.close > 22 && <div className="small muted">Geç saate kadar açık kalabilirsin. Sadece 22:00’den sonra alkol satışı yasak, o saatten sonra rafı kapat.</div>}
      </div>
    </Panel>
  );
}

// ======================= AYARLAR =======================
function Settings({ g, shop }: { g: GameState; shop: Shop }) {
  const act = useAct();
  const ask = useAsk();
  const openShop = useGame((s) => s.openShop);
  const [name, setName] = useState(shop.name);
  const [moveTo, setMoveTo] = useState('');
  const city = getCity(shop.cityId);
  // politikalar iş koluna göre: bozulan malı olmayana SKT, çiçekçiye askıda, emlakçıya veresiye gösterme
  const perishes = getLine(shop.lineId).categories.some((c) => !c.service && c.perish > 0);
  const wilt = wiltLine(shop.lineId);
  const askida = askidaName(shop.lineId);
  const line = getLine(shop.lineId);
  const pill = <K extends 'sktPolicy'>(key: K, labels: string[]) => (
    <div className="pill-group">
      {labels.map((l, i) => (
        <button key={l} className={shop[key] === i ? 'on' : ''} onClick={() => act((s) => A.setShopSetting(s, shop.id, key, i as Shop[K]), true)}>
          {l}
        </button>
      ))}
    </div>
  );
  const yn = (key: 'sundayOpen' | 'veresiye' | 'askidaEkmek') => (
    <div className="pill-group">
      <button className={shop[key] ? 'on' : ''} onClick={() => act((s) => A.setShopSetting(s, shop.id, key, true))}>
        Evet
      </button>
      <button className={!shop[key] ? 'on' : ''} onClick={() => act((s) => A.setShopSetting(s, shop.id, key, false), true)}>
        Hayır
      </button>
    </div>
  );
  return (
    <div className="grid g2">
      <HoursPanel g={g} shop={shop} />
      <Panel fold={shop.expiredRisk <= 25} title="İşletme politikaları">
        <div className="setting">
          <div className="sl">
            Pazar günü açık<small>Kapalıysa sen ve çalışanların dinlenir.</small>
          </div>
          {yn('sundayOpen')}
        </div>
        {perishes && (
          <div className="setting">
            <div className="sl">
              {wilt ? (
                <>
                  Solmuş çiçek ayıklama<small>Gevşek: daha az fire ama solgun çiçek vitrinde kalır, itibar düşer. Sıkı: fire çok, vitrin hep taze.</small>
                </>
              ) : (
                <>
                  SKT (son kullanma) kontrolü<small>Gevşek: daha az fire ama tarihi geçmiş ürün cezası riski. Sıkı: fire çok, risk yok.</small>
                </>
              )}
            </div>
            {pill('sktPolicy', ['Sıkı', 'Normal', 'Gevşek'])}
          </div>
        )}
        {(hasVeresiye(shop.lineId) || shop.veresiye) && (
          <div className="setting">
            <div className="sl">
              Veresiye defteri<small>Dar gelirli mahallede müşteri bağlar. Bazıları ödemez.</small>
            </div>
            {yn('veresiye')}
          </div>
        )}
        {(askida || shop.askidaEkmek) && (
          <div className="setting">
            <div className="sl">
              {askida ?? 'Askıda'} uygulaması<small>Müşteriler ihtiyaç sahibi için önceden öder, sen de katkı verirsin. İtibar artar, küçük maliyet.</small>
            </div>
            {yn('askidaEkmek')}
          </div>
        )}
        {perishes && (
          <div className="kv" style={{ marginTop: 8 }}>
            <span>{wilt ? 'Solgun çiçek riski' : 'SKT riski'}</span>
            <b className={shop.expiredRisk > 25 ? 'bad' : ''}>{Math.round(shop.expiredRisk)}/100</b>
          </div>
        )}
      </Panel>
      <div className="col" style={{ gap: 14 }}>
        <Panel fold title="Tabela adı">
          <div className="row">
            <input value={name} maxLength={28} onChange={(e) => setName(e.target.value)} style={{ flex: 1 }} />
            <Btn onClick={() => act((s) => A.renameShop(s, shop.id, name))} disabled={name === shop.name}>
              Değiştir ({fmtTL(A.renameCost(g, shop))})
            </Btn>
          </div>
          <Help>İsim değişikliği resmi işlem ister: ticaret sicili, vergi dairesi, belediye tabela izni ve yeni tabela. Dükkan ve şirket büyüdükçe pahalanır, müşterilerin bir kısmı da yeni adı tanımaz.</Help>
        </Panel>
        <Panel fold title="Büyü / küçül / taşın">
          <div className="col">
            {shop.relocateDeadline > 0 && <div className="alert bad">{shop.relocateDeadline - g.day} gün içinde taşınmazsan dükkan kapanacak!</div>}
            <div className="row">
              <Btn disabled={shop.tier === 0} onClick={() => ask('Dükkan bir seviye küçülsün mü? Kira düşer, ekipmanın bir kısmı satılır.', () => act((s) => A.downgradeTier(s, shop.id)))}>
                Küçül ({shop.tier > 0 ? line.tiers[shop.tier - 1].name : '—'})
              </Btn>
            </div>
            <div className="row">
              <select value={moveTo} onChange={(e) => setMoveTo(e.target.value)} style={{ flex: 1 }}>
                <option value="">Taşınılacak semti seç…</option>
                {city.neighborhoods.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.name} (kira ~{fmtTL(n.rent * g.econ.priceIndex * line.tiers[shop.tier].rentMult)})
                  </option>
                ))}
              </select>
              <Btn disabled={!moveTo} onClick={() => act((s) => A.relocateShop(s, shop.id, moveTo))}>
                Taşın
              </Btn>
            </div>
            <Btn
              kind="danger"
              onClick={() => {
                ask(`${shop.name} devredilsin/kapatılsın mı? Devir bedeli ~${fmtTL(A.sellValue(g, shop))}`, () => {
                  act((s) => A.closeShop(s, shop.id, 'Devredildi'));
                  openShop(null);
                });
              }}
            >
              Dükkanı devret / kapat (~{fmtTL(A.sellValue(g, shop))})
            </Btn>
          </div>
        </Panel>
      </div>
      {void SIGN_MAP}
      {void ADDON_MAP}
      {void activeCategories}
    </div>
  );
}
