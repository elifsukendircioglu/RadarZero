# RadarZero — Web sürümü

Terminal oyununun tarayıcıda baştan sona oynanan sürümü. Kurallar Python koduyla aynıdır: `rules.js`, `board.py`, `computer.py` ve `main.py`'deki koordinat ayrıştırmanın satır satır JavaScript karşılığıdır. Sunucu, Python veya kurulum gerekmez; statik bir sitedir.

## Çalıştırma

1. `radarzero/frontend/` klasörünü aç.
2. `index.html` dosyasına çift tıkla. Varsayılan tarayıcıda (Chrome, Edge, Firefox) açılır.

Python, Node veya internet gerekmez. İnternet yoksa yalnızca yazı tipleri sistem yazı tipine düşer.

## Dosyalar

```text
frontend/
├── index.html          # Sayfa yapısı: başlık, iki tahta, koordinat kutusu, durum, filo, günlük, diyaloglar
├── style.css           # Radar teması, yerleşim (telefon/tablet/masaüstü), animasyonlar
├── rules.js            # Oyun kuralları: Board, Ship, Computer, parseCoordinate (Python'un JS karşılığı)
├── game.js             # main.py'nin rolü: tur akışı, ekran, animasyon, ses, giriş
├── tests/rules.test.js # rules.js testleri (Python testlerinin karşılığı)
├── README.md           # English version
└── README.tr.md        # Bu dosya (Türkçe)
```

## Nasıl oynanır

- **Hedef radarı**ndaki bir kareye tıkla, ok tuşlarıyla gezip Enter'a bas ya da terminaldeki gibi **Hedef koordinat** kutusuna `C4` yazıp Ateş'e bas.
- Hatalı koordinatta Python sürümüyle aynı uyarı çıkar. Zaten ateş ettiğin kareyi seçersen sıran gitmez, yeniden seçersin.
- Sonuç: **Iska** (su halkası), **İsabet** (parlama), **Gemi Batırıldı** (gemi vurgulanır, bildirim çıkar).
- Ardından bilgisayar düşünür ve senin tahtana ateş eder; sıra sana döner.
- Rakip filonun tamamını ilk batıran kazanır; sonuç ekranı istatistikleri gösterir.

| Kontrol | Ne yapar |
|---|---|
| Yeni Oyun | Gemileri yeniden rastgele yerleştirip oyunu baştan başlatır |
| Oyunu Bırak (ya da kutuya `Q`) | Oyunu bitirir, düşman gemilerini gösterir (Python'daki `Q`) |
| Duraklat / Devam Et (`P`) | Zamanlayıcıları ve animasyonları dondurur |
| Ses (`M`) | Web Audio ile üretilen efektleri açar/kapatır (ses dosyası yok) |
| Hareketi azalt | Animasyonları kısaltır, radar taramasını kapatır. İşletim sisteminde "hareketi azalt" açıksa otomatik etkin gelir (`prefers-reduced-motion`) |

## Kurallar ve Python sürümüyle ilişki

Kurallar Python oyunuyla aynıdır: 8×8 tahta, A–H / 1–8, filo Zırhlı (4), Kruvazör (3), Denizaltı (3), Muhrip (2); gemiler rastgele, yatay/dikey, çakışmasız; önce oyuncu ateş eder; bilgisayar daha önce ateş etmediği karelerden rastgele seçer; rakibin bütün gemilerini ilk batıran kazanır.

| Python | Web |
|---|---|
| `board.py` (`Board`, `Ship`, `shoot`, `place_ships_randomly`) | `rules.js` (`Board`, `Ship`, `shoot`, `placeShipsRandomly`) |
| `computer.py` (`Computer.choose_shot`) | `rules.js` (`Computer.chooseShot`) |
| `main.py` (`parse_coordinate`, `QUIT_WORDS`) | `rules.js` (`parseCoordinate`, `isQuitWord`) |
| `main.py` (`play_game`, `Screen`) | `game.js` |

## Testler

Node.js varsa (yalnızca geliştirme için, oyunu oynamak için gerekmez):

```text
cd radarzero/frontend
node --test
```
