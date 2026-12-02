import { useRef, useState } from 'react';
import { useGame, listSaves, deleteSave } from '../../store';
import type { GameState } from '../../game/types';
import { Btn, Modal, Panel } from '../components';
import { HowTo } from './MainMenu';
import { takeVacation, joinEsnafOdasi } from '../../game/engine/actions';
import { fmtTL } from '../../game/engine/util';

export default function Settings() {
  const g = useGame((s) => s.game)!;
  const save = useGame((s) => s.save);
  const load = useGame((s) => s.load);
  const loadState = useGame((s) => s.loadState);
  const quit = useGame((s) => s.quit);
  const toast = useGame((s) => s.toast);
  const act = useGame((s) => s.act);
  const [, setTick] = useState(0);
  const [how, setHow] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const saves = listSaves();
  const exportSave = () => {
    const blob = new Blob([JSON.stringify(g)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `kepenk-${g.company.name.replace(/\s+/g, '_')}-gun${g.day}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };
  return (
    <div className="col" style={{ gap: 14 }}>
      <div className="page-h">
        <div>
          <h1>Kayıt & Ayarlar</h1>
          <p>Oyun her ayın başında otomatik kaydedilir.</p>
        </div>
      </div>
      <div className="grid g2">
        <Panel title="Kayıt yuvaları">
          <div className="col">
            {['1', '2', '3'].map((slot) => {
              const sv = saves.find((x) => x.slot === slot);
              return (
                <div key={slot} className="setting">
                  <div className="sl">
                    <b>💾 Yuva {slot}</b>
                    <small>{sv ? `${sv.company} · ${sv.label} · ${new Date(sv.savedAt).toLocaleString('tr-TR')}` : 'Boş'}</small>
                  </div>
                  <div className="row" style={{ gap: 4 }}>
                    <Btn small kind="primary" onClick={() => (save(slot), setTick((t) => t + 1))}>
                      Kaydet
                    </Btn>
                    <Btn small disabled={!sv} onClick={() => confirm('Mevcut oyun kaydedilmemiş ilerlemeyi kaybedebilir. Yüklensin mi?') && load(slot)}>
                      Yükle
                    </Btn>
                    <Btn small kind="danger" disabled={!sv} onClick={() => (deleteSave(slot), setTick((t) => t + 1))}>
                      Sil
                    </Btn>
                  </div>
                </div>
              );
            })}
            <div className="setting">
              <div className="sl">
                <b>⏱️ Otomatik kayıt</b>
                <small>{saves.find((x) => x.slot === 'auto')?.label ?? '—'}</small>
              </div>
              <Btn small onClick={() => (save('auto'), setTick((t) => t + 1))}>
                Şimdi kaydet
              </Btn>
            </div>
            <div className="row">
              <Btn onClick={exportSave}>📤 Dosyaya aktar</Btn>
              <Btn onClick={() => fileRef.current?.click()}>📥 Dosyadan yükle</Btn>
              <input
                ref={fileRef}
                type="file"
                accept=".json"
                style={{ display: 'none' }}
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  try {
                    const st = JSON.parse(await f.text()) as GameState;
                    if (!st.shops || !st.econ) throw new Error();
                    loadState(st);
                    toast('Kayıt yüklendi.');
                  } catch {
                    toast('Geçersiz kayıt dosyası.', false);
                  }
                }}
              />
            </div>
          </div>
        </Panel>
        <Panel title="Patron">
          <div className="col">
            <div className="kv">
              <span>Stres</span>
              <b className={g.owner.stress > 80 ? 'bad' : ''}>{Math.round(g.owner.stress)}/100</b>
            </div>
            <div className="kv">
              <span>Tecrübe</span>
              <b>{Math.floor(g.owner.experience / 30)} ay tezgah başı</b>
            </div>
            <div className="kv">
              <span>Hastane</span>
              <b>{g.owner.hospitalizations} kez</b>
            </div>
            <div className="kv">
              <span>Sicil</span>
              <b className={g.owner.criminalRecord >= 1 ? 'bad' : 'good'}>{g.owner.criminalRecord >= 1 ? `${g.owner.criminalRecord} kayıt` : 'Temiz'}</b>
            </div>
            <div className="row">
              <Btn onClick={() => act((s) => takeVacation(s, 3))}>🏞️ 3 günlük mola ({fmtTL(12000 * g.econ.priceIndex)})</Btn>
              <Btn onClick={() => act((s) => takeVacation(s, 7))}>🏖️ 1 hafta tatil ({fmtTL(35000 * g.econ.priceIndex)})</Btn>
            </div>
            {!g.company.esnafOdasi && <Btn onClick={() => act((s) => joinEsnafOdasi(s))}>🏛️ Esnaf odasına üye ol</Btn>}
          </div>
        </Panel>
      </div>
      <Panel title="Oyun">
        <div className="row">
          <Btn onClick={() => setHow(true)}>❓ Nasıl oynanır?</Btn>
          <Btn
            kind="danger"
            onClick={() => {
              save('auto');
              quit();
            }}
          >
            🚪 Kaydet ve ana menüye dön
          </Btn>
        </div>
      </Panel>
      {how && (
        <Modal title="Nasıl oynanır?" onClose={() => setHow(false)}>
          <HowTo />
        </Modal>
      )}
    </div>
  );
}
