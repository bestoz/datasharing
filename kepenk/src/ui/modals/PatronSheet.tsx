// Üstteki Stres kutusuna dokununca açılan patron penceresi: neden yorgunsun, nasıl dinlenirsin
import { useGame } from '../../store';
import { takeVacation, setShopSetting, joinEsnafOdasi } from '../../game/engine/actions';
import { staffing } from '../../game/engine/hours';
import { fmtTL } from '../../game/engine/util';
import { Bar, Modal } from '../components';
import { BADGES, badgesEarned } from '../../game/engine/achievements';

export default function PatronSheet({ onClose }: { onClose: () => void }) {
  const g = useGame((s) => s.game)!;
  const act = useGame((s) => s.act);
  const st = Math.round(g.owner.stress);
  const shop = g.shops.find((x) => x.id === g.owner.shopId);
  const away = g.owner.awayUntil > g.day;
  const level = st < 40 ? 'Rahatsın, işler yolunda.' : st < 65 ? 'Biraz yorgunsun.' : st < 85 ? 'Çok yorgunsun, dinlenmelisin.' : 'Tehlikedesin! Bu tempoda kalp krizi geçirebilirsin.';
  const reasons: string[] = [];
  if (shop) {
    const oh = staffing(g, shop).ownerHours;
    if (oh >= 10) reasons.push(`Günde ${Math.round(oh)} saat dükkandasın.`);
    if (shop.sundayOpen) reasons.push('Pazar günleri de açıksın, hiç tatil yapmıyorsun.');
  }
  if (g.cash < 0) reasons.push('Kasa eksi, borç kafanı meşgul ediyor.');
  const unmanaged = g.shops.filter((x) => x.id !== g.owner.shopId && !x.staff.some((y) => y.role === 'mudur')).length;
  if (unmanaged) reasons.push(`${unmanaged} dükkanın müdürsüz, aklın orada.`);
  if (g.loans.some((l) => l.kind === 'tefeci')) reasons.push('Tefeci borcun var.');
  const mola = 12000 * g.econ.priceIndex;
  const tatil = 35000 * g.econ.priceIndex;
  return (
    <Modal title={`Patron: ${g.owner.name}`} onClose={onClose}>
      <div className="col" style={{ gap: 12 }}>
        <Bar value={st} tone={st >= 85 ? 'bad' : st >= 65 ? 'warn' : 'good'} label={<><span>Stres</span><span>{st}/100</span></>} />
        <p style={{ margin: 0, fontSize: 15 }}>
          <b>{level}</b>
        </p>
        {reasons.length > 0 && (
          <div className="col" style={{ gap: 4 }}>
            <span className="small muted">Seni yoran şeyler:</span>
            {reasons.map((r) => (
              <span key={r} className="small">
                • {r}
              </span>
            ))}
          </div>
        )}
        {away ? (
          <div className="hours-note good">Şu an dinleniyorsun. {g.owner.awayUntil - g.day} gün sonra dükkana dönüyorsun.</div>
        ) : (
          <>
            <div className="small muted">Uzaktayken dükkana çalışanların bakar. Hiç çalışanın yoksa dükkan kapalı kalır.</div>
            <div className="sheet-actions" style={{ marginTop: 0 }}>
              <button className="btn" onClick={() => act((s) => takeVacation(s, 3)) && onClose()}>
                <span className="btn2">
                  3 gün mola<small>{fmtTL(mola)}</small>
                </span>
              </button>
              <button className="btn primary" onClick={() => act((s) => takeVacation(s, 7)) && onClose()}>
                <span className="btn2">
                  1 hafta tatil<small>{fmtTL(tatil)}</small>
                </span>
              </button>
            </div>
            {shop?.sundayOpen && (
              <button className="btn" onClick={() => act((s) => setShopSetting(s, shop.id, 'sundayOpen', false))}>
                Pazar günleri dükkanı kapat
              </button>
            )}
          </>
        )}
        <div className="small muted" style={{ lineHeight: 1.5 }}>
          80 üstünde tezgahta verimin düşer, çalışanların morali bozulur. 90 üstünde kalp krizi riski başlar. Tatil, Pazar kapalı, tavla ve iyi bir müdür stresi düşürür.
        </div>
        <div className="kv">
          <span>Tecrübe</span>
          <b>{Math.floor(g.owner.experience / 30)} ay tezgah başı</b>
        </div>
        {g.owner.hospitalizations > 0 && (
          <div className="kv">
            <span>Hastane</span>
            <b>{g.owner.hospitalizations} kez</b>
          </div>
        )}
        <div className="kv">
          <span>Sicil</span>
          <b className={g.owner.criminalRecord >= 1 ? 'bad' : 'good'}>{g.owner.criminalRecord >= 1 ? `${g.owner.criminalRecord} kayıt` : 'Temiz'}</b>
        </div>
        {!g.company.esnafOdasi && (
          <button className="btn" onClick={() => act((s) => joinEsnafOdasi(s))}>
            <span className="btn2">
              Esnaf odasına üye ol ({fmtTL(3000 * g.econ.priceIndex)})<small>Hukuki destek ve esnaf dayanışması</small>
            </span>
          </button>
        )}
        <div className="col" style={{ gap: 6 }}>
          <span className="small muted">
            Rozetlerin · {Object.keys(badgesEarned(g)).length}/{BADGES.length}
          </span>
          <div className="badges">
            {BADGES.map((b) => {
              const has = badgesEarned(g)[b.id] !== undefined;
              return (
                <div key={b.id} className={`badge ${has ? 'on' : ''}`} title={b.desc}>
                  <b>{b.name}</b>
                  <small>{b.desc}</small>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </Modal>
  );
}
