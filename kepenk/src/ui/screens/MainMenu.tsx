import { useMemo, useRef, useState } from 'react';
import { useGame, listSaves } from '../../store';
import { Btn, Modal } from '../components';
import { ShopCanvas } from '../pixel/ShopCanvas';
import { createPreviewGame } from '../preview';
import type { GameState } from '../../game/types';

export function HowTo() {
  return (
    <div className="col" style={{ lineHeight: 1.55 }}>
      <p>
        <b>Kepenk</b> bir esnaflık ve işletmecilik simülasyonu. Türkiye’de bir şehir ve semt seçip küçük bir dükkanla başlıyorsun. Hedefin hayatta kalmak, büyümek ve kendi hikâyeni yazmak.
      </p>
      <ul>
        <li>
          <b>Zaman:</b> Üstteki ⏸ ▶ ▶▶ ▶▶▶ ile hızı ayarla (klavye: Boşluk, 1, 2, 3). Olaylar çıkınca oyun durur ve karar beklenir.
        </li>
        <li>
          <b>Dükkan:</b> Fiyatları, tedarikçiyi, personeli, reyonları, dekoru ve tabelayı yönet. Stok bitmesin, ürün bozulmasın, müşteri kuyrukta beklemesin.
        </li>
        <li>
          <b>Semt:</b> Alım gücü, yaya yoğunluğu, hırsızlık, rakip sayısı ve müşteri profili satışlarını belirler. Pahalı ürün yoksul semtte satmaz.
        </li>
        <li>
          <b>Para:</b> Kira, maaş ve faturalar ay başında ödenir. Kasa eksiye düşerse banka limiti (KMH) devreye girer; limit de aşılırsa icra ve iflas kapıda.
        </li>
        <li>
          <b>Stres:</b> Üstteki stres göstergesi 80’i geçerse verimin ve çalışanların morali düşer. 90’ı geçerse kalp krizi riski var. Tatil yap, müdür al, Pazar günü kapat.
        </li>
        <li>
          <b>Büyüme:</b> Dükkanı büyüt (Bakkal → Mini Market → Süpermarket), yeni şubeler aç, marka tescil et, şirketleş, kendi ürününü üret, franchise ver, yurt dışına açıl.
        </li>
        <li>
          <b>Sonlar:</b> İflas, tefeci, hapis, sağlık, mahallenin efsanesi, büyük satış, halka arz, dünya markası… Birçok son var.
        </li>
      </ul>
      <p className="muted small">Oyun her ay otomatik kaydedilir. Ayarlar ekranından 3 ayrı yuvaya kaydedebilir, dosyaya aktarabilirsin.</p>
    </div>
  );
}

export default function MainMenu() {
  const setScreen = useGame((s) => s.setScreen);
  const load = useGame((s) => s.load);
  const loadState = useGame((s) => s.loadState);
  const toast = useGame((s) => s.toast);
  const [how, setHow] = useState(false);
  const [showLoad, setShowLoad] = useState(false);
  const saves = listSaves();
  const auto = saves.find((s) => s.slot === 'auto');
  const fileRef = useRef<HTMLInputElement>(null);
  const preview = useMemo(() => createPreviewGame({ lineId: 'bakkal', nbId: 'istanbul-uskudar', name: 'Kepenk Market', decor: 'retro', sign: 'kutu', addons: ['tekel', 'klima', 'kamera'] }), []);
  return (
    <div className="menu">
      <div className="menu-box">
        <div>
          <div className="menu-title">
            KEP<span>ENK</span>
          </div>
          <div className="menu-sub">
            Esnaftan holdinge bir Türkiye hikâyesi. Bir bakkalla başla; zincir ol, batma, kepengi açık tut.
          </div>
          <div className="menu-actions">
            {auto && (
              <Btn kind="primary" onClick={() => load('auto')}>
                ▶ Devam et — {auto.company} ({auto.label})
              </Btn>
            )}
            <Btn kind={auto ? 'normal' : 'primary'} onClick={() => setScreen('new')}>
              🆕 Yeni oyun
            </Btn>
            <Btn onClick={() => setShowLoad(true)} disabled={!saves.length}>
              📂 Kayıt yükle
            </Btn>
            <Btn onClick={() => fileRef.current?.click()}>📥 Dosyadan yükle</Btn>
            <Btn onClick={() => setHow(true)}>❓ Nasıl oynanır?</Btn>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            style={{ display: 'none' }}
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              try {
                const g = JSON.parse(await f.text()) as GameState;
                if (!g.shops || !g.econ) throw new Error('bad');
                loadState(g);
              } catch {
                toast('Bu dosya bir Kepenk kaydı değil.', false);
              }
            }}
          />
        </div>
        <div>
          <ShopCanvas g={preview.g} shop={preview.shop} />
        </div>
      </div>
      {how && (
        <Modal title="Nasıl oynanır?" onClose={() => setHow(false)}>
          <HowTo />
        </Modal>
      )}
      {showLoad && (
        <Modal title="Kayıt yükle" onClose={() => setShowLoad(false)}>
          <div className="col">
            {saves.map((s) => (
              <button key={s.slot} className="choice" onClick={() => load(s.slot)}>
                <b>
                  {s.slot === 'auto' ? '⏱️ Otomatik kayıt' : `💾 Yuva ${s.slot}`} — {s.company}
                </b>
                <small>
                  {s.owner} · Oyun tarihi {s.label} · {new Date(s.savedAt).toLocaleString('tr-TR')}
                </small>
              </button>
            ))}
          </div>
        </Modal>
      )}
    </div>
  );
}
