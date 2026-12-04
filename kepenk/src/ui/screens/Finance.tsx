import { useState } from 'react';
import { useGame } from '../../store';
import { loanOffers, takeLoan, prepayLoan, installmentFor, overdraftLimit, totalDebt, declaredRevenue, monthlyFixedCosts, type LoanOffer } from '../../game/engine/finance';
import { partnerOffers, acceptPartner, buyoutPartner, buyoutPrice, sellOwnShare, companyValuation } from '../../game/engine/company';
import { setTaxPolicy } from '../../game/engine/actions';
import { fmtPct, fmtTL } from '../../game/engine/util';
import { portfolioValue } from '../../game/engine/invest';
import { Bar, Btn, GLOSSARY, Help, Hint, Modal, Money, Panel, Stat, Tag } from '../components';

import type { MonthWhy } from '../../game/engine/monthwhy';

export default function Finance() {
  const g = useGame((s) => s.game)!;
  const act = useGame((s) => s.act);
  const ask = useGame((s) => s.confirm);
  const go = useGame((s) => s.go);
  const [offer, setOffer] = useState<LoanOffer | null>(null);
  const [amount, setAmount] = useState(0);
  const [term, setTerm] = useState(12);
  const offers = loanOffers(g);
  const fixed = monthlyFixedCosts(g);
  const months = [...g.monthly].reverse().slice(0, 12);
  const rows: [string, keyof (typeof g.monthly)[number], boolean][] = [
    ['Ciro', 'revenue', true],
    ['Diğer gelir', 'income', true],
    ['Satılan malın maliyeti', 'cogs', false],
    ['Fire (bozulan)', 'waste', false],
    ['Hırsızlık & kayıp', 'theft', false],
    ['Kira', 'rent', false],
    ['Maaşlar', 'wages', false],
    ['Faturalar', 'utilities', false],
    ['Pazarlama', 'marketing', false],
    ['Tamir & bakım', 'repairs', false],
    ['Cezalar', 'fines', false],
    ['Faiz', 'interest', false],
    ['Vergi', 'tax', false],
    ['Diğer gider', 'other', false],
  ];
  return (
    <div className="col" style={{ gap: 14 }}>
      <div className="page-h">
        <div>
          <h1>Finans</h1>
          <p>Krediler, ortaklar, vergiler ve aylık gelir-gider tablosu.</p>
        </div>
      </div>
      {/* önce en basit soru: para nereden geldi, nereye gitti; krediler ve ortaklar sonra */}
      {months[0] && (
        <Panel title={`${months[0].label}: paran nereden geldi, nereye gitti?`}>
          <p className="caption">
            {months[0].profit >= 0 ? `Geçen ay gelirin giderlerini ${fmtTL(months[0].profit)} geçti. Aferin!` : `Geçen ay giderlerin gelirini ${fmtTL(-months[0].profit)} aştı. En büyük kalemlere bak.`}
          </p>
          {(() => {
            const m = months[0];
            const items: [string, number, boolean][] = [
              ['Satışlar', m.revenue + m.income, true],
              ['Mal alımı', m.cogs + m.waste, false],
              ['Kira', m.rent, false],
              ['Maaşlar', m.wages, false],
              ['Faturalar', m.utilities, false],
              ['Vergi', m.tax, false],
              ['Diğer', m.other + m.marketing + m.repairs + m.fines + m.interest + m.theft, false],
            ];
            const max = Math.max(1, ...items.map((x) => x[1]));
            return items.map(([l, v, inc]) => (
              <div key={l} className="flow-row">
                <span>{l}</span>
                <div className={`flow-bar ${inc ? 'in' : ''}`} style={{ width: `${Math.max(2, (v / max) * 100)}%` }} />
                <span className="r mono">{inc ? '+' : '−'}{fmtTL(v)}</span>
              </div>
            ));
          })()}
        </Panel>
      )}
      <MonthWhyPanel />
      <div className="grid g5">
        <Stat label="Eksi limit (KMH)" value={fmtTL(overdraftLimit(g))} sub={<>Kasa eksiye düşerse kullanılır <Hint text={GLOSSARY.kmh} /></>} />
        <Stat label="Toplam borç" value={fmtTL(totalDebt(g))} sub={`${g.loans.length} kredi`} />
        <Stat label="Kredi notu" sub={<Hint text={GLOSSARY.kredinotu} />} value={Math.round(g.company.creditScore)} tone={g.company.creditScore < 30 ? 'bad' : g.company.creditScore > 70 ? 'good' : undefined} />
        <Stat label="Sabit giderler/ay" value={fmtTL(fixed.total)} sub="Muhasebe, Bağkur, yöneticiler" />
        <Stat
          label="Birikim ve yatırım"
          value={fmtTL(portfolioValue(g))}
          sub={
            <button className="chip go" onClick={() => go('piyasa')}>
              Piyasa’da yönet
            </button>
          }
        />
      </div>
      <div className="grid g2">
        <Panel fold title="Kredi teklifleri">
          <div className="col">
            {offers.some((o) => !o.available) && <div className="small muted">Büyüdükçe ve şirketleştikçe daha büyük ve ucuz krediler açılır.</div>}
            {offers.filter((o) => o.available).map((o) => (
              <div key={o.kind} className={`card ${o.available ? '' : 'off'}`} style={{ cursor: 'default' }}>
                <div className="row between">
                  <b>{o.name}</b>
                  <Tag tone={o.kind === 'tefeci' ? 'bad' : 'info'}>aylık %{(o.monthlyRate * 100).toFixed(1)}</Tag>
                </div>
                <p>{o.desc}</p>
                <div className="row between">
                  <span className="small">Üst limit: {fmtTL(o.max)}</span>
                  {o.available ? (
                    <Btn
                      small
                      kind={o.kind === 'tefeci' ? 'danger' : 'primary'}
                      onClick={() => {
                        setOffer(o);
                        setAmount(Math.round(o.max / 2 / 1000) * 1000);
                        setTerm(o.terms[Math.min(1, o.terms.length - 1)]);
                      }}
                    >
                      Başvur
                    </Btn>
                  ) : (
                    <span className="small warn">{o.reason}</span>
                  )}
                </div>
              </div>
            ))}
            <Help>Bankalar beyan ettiğin ciroya bakar: kayıt dışı satış yaparsan kredi limitin düşer. Taksit ödenmezse kredi notu düşer, 3 taksitte haciz gelir.</Help>
          </div>
        </Panel>
        <Panel title="Aktif krediler" className="flush">
          <table className="t stack">
            <thead>
              <tr>
                <th>Kredi</th>
                <th className="r">Kalan</th>
                <th className="r">Taksit</th>
                <th className="r">Ay</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {g.loans.map((l) => (
                <tr key={l.id}>
                  <td>
                    <b>{l.name}</b> {l.missed > 0 && <Tag tone="bad">{l.missed} gecikme</Tag>}
                    <div className="small muted">aylık faiz %{(l.monthlyRate * 100).toFixed(1)}</div>
                  </td>
                  <td className="r">{fmtTL(l.balance)}</td>
                  <td className="r">{fmtTL(l.installment)}</td>
                  <td className="r">{l.monthsLeft}</td>
                  <td>
                    <Btn small disabled={g.cash < l.balance * 1.02} onClick={() => act((s) => (prepayLoan(s, l.id) ? { ok: true, msg: 'Kredi kapatıldı.' } : { ok: false, msg: 'Nakit yetmiyor.' }))}>
                      Kapat
                    </Btn>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!g.loans.length && <div className="empty" style={{ margin: 12 }}>Borcun yok.</div>}
        </Panel>
      </div>
      <div className="grid g2">
        <Panel fold title="Ortaklar" right={<span>Senin payın: <b>%{Math.round(g.company.ownership * 100)}</b></span>}>
          <div className="col">
            {g.partners.map((p) => (
              <div key={p.id} className="card" style={{ cursor: 'default' }}>
                <div className="row between">
                  <b>
                    {p.name} <span className="muted small">%{Math.round(p.share * 100)}</span>
                  </b>
                  <Tag tone={p.mood < 35 ? 'bad' : p.mood > 65 ? 'good' : 'warn'}>{p.mood < 35 ? 'Kızgın' : p.mood > 65 ? 'Memnun' : 'Huzursuz'}</Tag>
                </div>
                <Bar value={p.mood} tone="auto" small />
                <div className="row between">
                  <span className="small muted">Yatırdığı: {fmtTL(p.invested)}</span>
                  <Btn small disabled={g.cash < buyoutPrice(g, p.id)} onClick={() => act((s) => buyoutPartner(s, p.id))}>
                    Payını al ({fmtTL(buyoutPrice(g, p.id))})
                  </Btn>
                </div>
              </div>
            ))}
            {g.partners.length > 0 && (
              <Btn small onClick={() => act((s) => sellOwnShare(s, 0.1))} disabled={g.company.ownership <= 0.4}>
                Payımın %10’unu ortağa sat (~{fmtTL(companyValuation(g) * 0.09)})
              </Btn>
            )}
            <b style={{ marginTop: 6 }}>Ortak bul</b>
            {partnerOffers(g).filter((o) => o.available).map((o, i) => (
              <div key={i} className={`setting ${o.available ? '' : 'disabled'}`}>
                <div className="sl">
                  <span>
                    <b>{o.name}</b> — %{Math.round(o.share * 100)} pay için {fmtTL(o.amount)}
                  </span>
                  <small>{o.available ? o.desc : o.reason}</small>
                </div>
                <Btn small disabled={!o.available} onClick={() => ask(`${o.name} %${Math.round(o.share * 100)} payla ortak olsun mu? Kâr payı alacak ve kararlarına karışacak.`, () => act((s) => acceptPartner(s, o)))}>
                  Ortaklığı kabul et
                </Btn>
              </div>
            ))}
            <Help>Şirket değeri ~{fmtTL(companyValuation(g))}. Ortaklar her ay kârdan pay alır. Memnun değillerse kavga çıkar. Zor günde aileden/mahalleden ortak, büyüyünce yatırımcı.</Help>
          </div>
        </Panel>
        <Panel fold title="Vergi & fiş politikası">
          <div className="col">
            {[
              { v: 0 as const, t: 'Dürüst esnaf', d: 'Her satışa fiş/fatura. Vergi tam ödenir. Bankalar seni sever.' },
              { v: 1 as const, t: 'Ara sıra fişsiz', d: 'Satışların ~%25’i kayıt dışı. Vergi azalır. Denetim riski ve kredi limiti düşer.' },
              { v: 2 as const, t: 'Çoğunlukla kayıt dışı', d: '~%55 kayıt dışı. Yakalanırsan ağır ceza, tekrarında hapis!' },
            ].map((o) => (
              <button key={o.v} className={`choice ${o.v === 2 ? 'bad' : o.v === 1 ? 'risky' : 'good'}`} style={g.taxPolicy === o.v ? { borderColor: 'var(--accent)', background: '#262216' } : {}} onClick={() => act((s) => setTaxPolicy(s, o.v))}>
                <b>
                  {g.taxPolicy === o.v ? '● ' : '○ '}
                  {o.t}
                </b>
                <small>{o.d}</small>
              </button>
            ))}
            {g.evadedTax > 0 && <div className="alert bad">Biriken vergi kaçağı: {fmtTL(g.evadedTax)} (yakalanırsan ~2,5 katı ceza)</div>}
            <div className="small muted">Bankanın gördüğü aylık ciro: {fmtTL(declaredRevenue(g))}. Denetim sayısı: {g.audits}.</div>
          </div>
        </Panel>
      </div>
      <details className="more">
        <summary>Detaylı aylık tablo (muhasebeciler için)</summary>
      <Panel fold title="Aylık gelir-gider tablosu" className="flush">
        <div style={{ overflow: 'auto' }}>
          <p className="small muted m-only" style={{ padding: '8px 12px 0' }}>
            Telefonda bu ay ve geçen ay gösteriliyor. Daha eski aylar için bilgisayardan bakabilirsin.
          </p>
          <table className="t fin-t">
            <thead>
              <tr>
                <th>Kalem</th>
                <th className="r">Bu ay (devam)</th>
                {months.map((m) => (
                  <th key={m.day} className="r">
                    {m.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(([label, key, plus]) => (
                <tr key={key}>
                  <td>{label}</td>
                  <td className={`r ${plus ? 'good' : ''}`}>{fmtTL((g.month as unknown as Record<string, number>)[key] ?? 0)}</td>
                  {months.map((m) => (
                    <td key={m.day} className={`r ${plus ? 'good' : ''}`}>
                      {fmtTL(m[key] as number)}
                    </td>
                  ))}
                </tr>
              ))}
              <tr>
                <td>
                  <b>Net kâr / zarar</b>
                </td>
                <td></td>
                {months.map((m) => (
                  <td key={m.day} className="r">
                    <b>
                      <Money v={m.profit} />
                    </b>
                  </td>
                ))}
              </tr>
              <tr>
                <td className="muted">Yatırım harcaması</td>
                <td className="r muted">{fmtTL(g.month.investment)}</td>
                {months.map((m) => (
                  <td key={m.day} className="r muted">
                    {fmtTL(m.investment)}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </Panel>
      </details>
      {offer && (
        <Modal title={offer.name} onClose={() => setOffer(null)}>
          <div className="col">
            <div className="field">
              <label>Tutar</label>
              <div className="slider">
                <input type="range" min={Math.min(50000, offer.max)} max={Math.max(50000, offer.max)} step={5000} value={amount} onChange={(e) => setAmount(Number(e.target.value))} />
                <b className="mono">{fmtTL(amount)}</b>
              </div>
            </div>
            <div className="field">
              <label>Vade</label>
              <div className="pill-group">
                {offer.terms.map((t) => (
                  <button key={t} className={term === t ? 'on' : ''} onClick={() => setTerm(t)}>
                    {t} ay
                  </button>
                ))}
              </div>
            </div>
            <div className="summary-line">
              <span>Aylık taksit</span>
              <b>{fmtTL(installmentFor(amount, offer.monthlyRate, term))}</b>
            </div>
            <div className="summary-line">
              <span>Toplam geri ödeme</span>
              <b>{fmtTL(installmentFor(amount, offer.monthlyRate, term) * term)}</b>
            </div>
            <div className="summary-line">
              <span>Toplam faiz</span>
              <b className="bad">{fmtTL(installmentFor(amount, offer.monthlyRate, term) * term - amount)}</b>
            </div>
            <div className="small muted">Yıllık maliyet ~{fmtPct(Math.pow(1 + offer.monthlyRate, 12) - 1, 0)}. Enflasyon aylık {fmtPct(g.econ.inflation)}.</div>
            <Btn
              kind={offer.kind === 'tefeci' ? 'danger' : 'primary'}
              onClick={() => {
                act((s) => (takeLoan(s, offer, amount, term) ? { ok: true, msg: `${fmtTL(amount)} hesabına geçti.` } : { ok: false, msg: 'Kredi verilemedi.' }));
                setOffer(null);
              }}
            >
              Krediyi çek
            </Btn>
          </div>
        </Modal>
      )}
    </div>
  );
}

/** Geçen ay kâr neden değişti: kalem kalem */
function MonthWhyPanel() {
  const g = useGame((s) => s.game)!;
  const openShop = useGame((s) => s.openShop);
  const why = g.flags.monthWhy as MonthWhy | null | undefined;
  if (!why) return null;
  const max = Math.max(...why.items.map((x) => Math.abs(x.amount)), 1);
  const items = [...why.items].sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount)).slice(0, 6);
  return (
    <Panel title={`${why.label}: kâr neden ${why.profitDelta < 0 ? 'düştü' : 'arttı'}?`}>
      <div className="col" style={{ gap: 8 }}>
        <div className="why-sum">{why.sentence}</div>
        <div className="why-bars">
          {items.map((x) => (
            <div key={x.label} className="why-row">
              <span className="why-l">{x.label}</span>
              <span className="why-track">
                <i className={x.amount < 0 ? 'neg' : 'pos'} style={{ width: `${Math.max(4, (Math.abs(x.amount) / max) * 100)}%` }} />
              </span>
              <span className={`why-v ${x.amount < 0 ? 'bad' : 'good'}`}>
                {x.amount < 0 ? '−' : '+'}
                {fmtTL(Math.abs(x.amount))}
              </span>
              {/* çubuk kâra etkiyi gösterir; gider kalemlerinde "Hırsızlık +7 bin" yanlış okunmasın */}
              {(x.note || !['Satış', 'Diğer gelir'].includes(x.label)) && <small className="why-n">{x.note ?? (x.amount > 0 ? 'azaldı' : 'arttı')}</small>}
            </div>
          ))}
        </div>
        {why.advice && (
          <div className="row between">
            <span className="small">{why.advice.text}</span>
            {why.advice.tab && why.advice.shopId && (
              <Btn small onClick={() => openShop(why.advice!.shopId!, why.advice!.tab, true)}>
                Göster
              </Btn>
            )}
          </div>
        )}
      </div>
    </Panel>
  );
}
