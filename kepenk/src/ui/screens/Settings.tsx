import { useRef, useState } from 'react';
import { useGame, listSaves, deleteSave } from '../../store';
import type { GameState } from '../../game/types';
import { Btn, Modal, Panel } from '../components';
import { HowTo } from './MainMenu';
import { setThemePref, themePref, type ThemePref } from '../theme';

export default function Settings() {
  const g = useGame((s) => s.game)!;
  const save = useGame((s) => s.save);
  const load = useGame((s) => s.load);
  const loadState = useGame((s) => s.loadState);
  const quit = useGame((s) => s.quit);
  const toast = useGame((s) => s.toast);
  const act = useGame((s) => s.act);
  const ask = useGame((s) => s.confirm);
  const [, setTick] = useState(0);
  const [how, setHow] = useState(false);
  const [paste, setPaste] = useState(false);
  const [pasteText, setPasteText] = useState('');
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
          <p>Oyun her hafta kendiliğinden kaydedilir.</p>
        </div>
      </div>
      <ThemePanel />
      <div className="grid g2">
        <Panel title="Kayıt yuvaları">
          <div className="col">
            {['1', '2', '3'].map((slot) => {
              const sv = saves.find((x) => x.slot === slot);
              return (
                <div key={slot} className="setting">
                  <div className="sl">
                    <b>Yuva {slot}</b>
                    <small>{sv ? `${sv.company} · ${sv.label} · ${new Date(sv.savedAt).toLocaleString('tr-TR')}` : 'Boş'}</small>
                  </div>
                  <div className="row" style={{ gap: 4 }}>
                    <Btn small kind="primary" onClick={() => (save(slot), setTick((t) => t + 1))}>
                      Kaydet
                    </Btn>
                    <Btn small disabled={!sv} onClick={() => ask('Mevcut oyun kaydedilmemiş ilerlemeyi kaybedebilir. Yüklensin mi?', () => load(slot))}>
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
                <b>Otomatik kayıt</b>
                <small>{saves.find((x) => x.slot === 'auto')?.label ?? '—'}</small>
              </div>
              <Btn small onClick={() => (save('auto'), setTick((t) => t + 1))}>
                Şimdi kaydet
              </Btn>
            </div>
            <details className="more">
              <summary>Yedekle ya da başka cihaza taşı</summary>
            <div className="row" style={{ marginTop: 8 }}>
              <Btn onClick={exportSave}>Dosyaya aktar</Btn>
              <Btn
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(JSON.stringify(g));
                    toast('Kayıt panoya kopyalandı. Bir yere yapıştırıp saklayabilirsin.');
                  } catch {
                    toast('Panoya kopyalanamadı.', false);
                  }
                }}
              >
                Kaydı kopyala
              </Btn>
              <Btn
                onClick={() => setPaste(true)}
              >
                Kopyalanmış kaydı yapıştır
              </Btn>
              <Btn onClick={() => fileRef.current?.click()}>Dosyadan yükle</Btn>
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
            </details>
          </div>
        </Panel>
      </div>
      <Panel title="Oyun">
        <div className="row">
          <Btn onClick={() => setHow(true)}>Nasıl oynanır?</Btn>
          <Btn
            kind="danger"
            onClick={() => {
              save('auto');
              quit();
            }}
          >
            Kaydet ve ana menüye dön
          </Btn>
        </div>
      </Panel>
      {paste && (
        <Modal title="Kaydı yapıştır" onClose={() => setPaste(false)}>
          <div className="col">
            <textarea value={pasteText} onChange={(e) => setPasteText(e.target.value)} rows={8} placeholder="Kopyaladığın kayıt metnini buraya yapıştır" />
            <Btn
              kind="primary"
              onClick={() => {
                try {
                  const st = JSON.parse(pasteText) as GameState;
                  if (!st.shops || !st.econ) throw new Error();
                  loadState(st);
                  setPaste(false);
                  toast('Kayıt yüklendi.');
                } catch {
                  toast('Bu metin geçerli bir kayıt değil.', false);
                }
              }}
            >
              Yükle
            </Btn>
          </div>
        </Modal>
      )}
      {how && (
        <Modal title="Nasıl oynanır?" onClose={() => setHow(false)}>
          <HowTo />
        </Modal>
      )}
    </div>
  );
}


function ThemePanel() {
  const [p, setP] = useState<ThemePref>(themePref());
  const opts: [ThemePref, string][] = [
    ['system', 'Sistem'],
    ['dark', 'Koyu'],
    ['light', 'Açık'],
  ];
  return (
    <Panel title="Görünüm">
      <div className="setting">
        <div className="sl">
          <b>Tema</b>
          <small>Sistem seçiliyse telefonunun ya da bilgisayarının ayarına göre açılır</small>
        </div>
        <div className="pill-group">
          {opts.map(([v, l]) => (
            <button
              key={v}
              className={p === v ? 'on' : ''}
              onClick={() => {
                setThemePref(v);
                setP(v);
              }}
            >
              {l}
            </button>
          ))}
        </div>
      </div>
    </Panel>
  );
}
