# RadarZero — Terminalde Amiral Battı (Battleship) Oyunu

Yalnızca **standart Python** kullanılarak yazılan, terminalde çalışan 8x8 Amiral Battı tarzı oyun. Oyunun adı **RadarZero**'dur.
*Modern Approaches to Software Development* dersi dönem projesidir.

> **Durum:** Planlama / tasarım aşaması. Aşağıdaki mimari ve arayüzler **planlanan tasarımı** anlatır; kodlama ilerledikçe güncellenecektir.

---

## İçindekiler

1. [Proje Özeti](#1-proje-özeti)
2. [Kapsam](#2-kapsam)
3. [Oyun Kuralları](#3-oyun-kuralları)
4. [Proje Yapısı](#4-proje-yapısı)
5. [Mimari ve Modül Tasarımı](#5-mimari-ve-modül-tasarımı)
6. [Veri Modeli](#6-veri-modeli)
7. [Oyun Akışı](#7-oyun-akışı)
8. [Algoritmalar ve Tasarım Kararları](#8-algoritmalar-ve-tasarım-kararları)
9. [Çalıştırma](#9-çalıştırma)
10. [Test Planı](#10-test-planı)
11. [Yol Haritası](#11-yol-haritası)
12. [Geliştirme Süreci](#12-geliştirme-süreci)
13. [Ekip](#13-ekip)

---

## 1. Proje Özeti

Oyuncu, bilgisayarın gizli tahtasındaki gemileri koordinat girerek (ör. `C4`) bulmaya çalışır; bilgisayar da oyuncunun tahtasına karşılık verir. Tüm gemilerini ilk batıran kazanır.

Proje bilinçli olarak küçük tutulmuştur (yaklaşık 150–200 satır):

- Harici kütüphane, veritabanı veya grafik arayüz **yoktur**.
- Kod, derste işlenen XOX örneğinin bir üst seviyesidir.
- İşlenen konular: iki boyutlu listeler, iç içe döngüler, hata yakalama (`try-except`), modüler kod yapısı.

## 2. Kapsam

| Must-have (ilk sürüm) | Nice-to-have |
|---|---|
| 8x8 tahta ve terminalde çizim | Bilgisayar için isabet sonrası çevreye akıllı atış |
| Gemilerin rastgele, taşmadan ve çakışmadan yerleştirilmesi | İnsan vs. İnsan modu (Pass & Play, ekran temizleme) |
| Koordinat girişi ve hatalı girişte yeniden sorma | |
| Atış sonuçları: ıska, isabet, battı, zaten vurulmuş | |
| Bilgisayarın rastgele atışı | |
| Kazananın ilanı | |

- **Filo:** 4–5 gemilik sade sürüm (kesin dizilim kodlamaya başlarken belirlenecek).
- **Kapsam dışı:** çevrim içi oynama, rütbe sistemi, grafik arayüz.

## 3. Oyun Kuralları

- Tahta 8x8'dir. Satırlar `A–H`, sütunlar `1–8` ile adlandırılır.
- Gemiler yatay veya dikey yerleştirilir; tahtadan taşamaz, birbiriyle çakışamaz.
- Oyuncular sırayla bir koordinata ateş eder.
- Hedef karede gemi varsa **isabet** (`X`), yoksa **ıska** (`O`) işaretlenir.
- Bir geminin tüm kareleri vurulursa gemi **batmış** sayılır.
- Rakibin tüm gemilerini ilk batıran oyuncu kazanır.

**Tahta sembolleri (taslak):**

| Sembol | Anlam |
|:---:|---|
| `~` | Boş / bilinmeyen deniz |
| `G` | Gemi (yalnızca kendi tahtanda görünür) |
| `X` | İsabet |
| `O` | Iska |

**Örnek radar görünümü (gemiler gizli):**

```
    1 2 3 4 5 6 7 8
 A  ~ ~ ~ ~ ~ ~ ~ ~
 B  ~ ~ O ~ ~ ~ ~ ~
 C  ~ ~ ~ X ~ ~ ~ ~
 D  ~ ~ ~ X ~ ~ ~ ~
 E  ~ ~ ~ ~ ~ ~ ~ ~
 ...
```

## 4. Proje Yapısı

```
radarzero/
├── main.py        # Oyun akışı, kullanıcı girişi, koordinat çevirme
├── board.py       # Tahta, gemiler, atış işleme, çizim
├── computer.py    # Bilgisayarın atış seçimi
├── README.md
└── docs/
    └── ilk-sunum.md   # İlk sunum hazırlık notları
```

## 5. Mimari ve Modül Tasarımı

### Bağımlılık yönü

```
        main.py
        /     \
  board.py   computer.py
```

- `main.py`, `board.py` ve `computer.py` modüllerini **import eder**.
- `board.py` ve `computer.py` birbirini ve `main.py`'yi **tanımaz**. Bilgisayarın tahta boyutuna ihtiyacı olduğu için boyut `choose_shot(size)` parametresiyle verilir; böylece modüller arasında bağımlılık oluşmaz.
- Bu ayrım sayesinde bilgisayarın stratejisi (ör. akıllı atış) diğer dosyalara dokunmadan değiştirilebilir.

### `board.py`

Tahtayı ve gemileri tutar; oyunun tüm tahta kurallarından sorumludur.

| Fonksiyon | Açıklama |
|---|---|
| `place_ships_randomly()` | Her gemi için rastgele satır, sütun ve yön seçer. Tahtadan taşıyorsa veya başka gemiyle çakışıyorsa yeniden dener. |
| `shoot(row, col)` | Atışı işler, tahtaya `O` veya `X` yazar ve sonucu döndürür: ıska, isabet, battı veya zaten vurulmuş. |
| `all_sunk()` | Tüm gemiler battıysa `True`, aksi halde `False` döndürür. |
| `draw(show_ships)` | Tahtayı satır harfleri ve sütun numaralarıyla çizer. `show_ships=True` kendi tahtada gemileri gösterir, `False` radar görünümünde gizler. |

### `computer.py`

| Fonksiyon | Açıklama |
|---|---|
| `choose_shot(size)` | Daha önce ateş edilmemiş rastgele bir kare seçer ve onu atılanlar kümesine ekler. |

Tuttuğu veri: daha önce ateş edilen karelerin kümesi.

### `main.py`

| Fonksiyon | Açıklama |
|---|---|
| `parse_coordinate(text)` | `"B4"` gibi metni `(1, 3)` gibi satır/sütun indeksine çevirir. Geçersiz girişte hata verir. |
| `ask_player_shot()` | Geçerli bir koordinat girilene kadar oyuncuya tekrar sorar (`try-except`). |
| `main()` | İki tahtayı kurar, `while` döngüsünde sırayla oyuncuyu ve bilgisayarı oynatır, sonuç mesajlarını yazar, kazananı ilan eder. |

## 6. Veri Modeli

**Tahta:** İç içe liste.

```python
grid = [['~' for _ in range(8)] for _ in range(8)]
```

**Gemiler (taslak):** Her gemi, kapladığı ve vurulan koordinatları tutar.

```python
ship = {
    "cells": [(2, 3), (2, 4), (2, 5)],  # kapladığı kareler
    "hits":  set(),                      # vurulan kareler
}
ships = [ship, ...]
```

- Bir gemi, `hits` kümesi `cells` kümesine eşit olduğunda batmıştır.
- `all_sunk()` tüm gemiler için bu koşulu kontrol eder.

**Atış sonucu (taslak):** `shoot()` dört durumdan birini döndürür: ıska, isabet, battı, zaten vurulmuş.

## 7. Oyun Akışı

```
Başla
 ├─ İki tahtayı oluştur (oyuncu, bilgisayar)
 ├─ Her tahtaya gemileri rastgele yerleştir
 └─ Döngü:
     1. Oyuncu koordinat girer  →  parse_coordinate  →  bilgisayar tahtasında shoot
     2. Bilgisayar tahtası: tüm gemiler battı mı?  →  evet ise oyuncu kazanır
     3. Bilgisayar choose_shot ile seçer  →  oyuncu tahtasında shoot
     4. Oyuncu tahtası: tüm gemiler battı mı?  →  evet ise bilgisayar kazanır
     5. Tahtaları çiz, sonucu yaz, döngüye dön
```

## 8. Algoritmalar ve Tasarım Kararları

**Koordinat çevirme.** Harf `ord()` ile satıra, rakam sütuna çevrilir:

```
satır = ord(harf.upper()) - ord('A')    # 'B' -> 1
sütun = int(rakam) - 1                  # '4' -> 3
```

Giriş şu durumlarda geçersiz sayılır: uzunluk 2 değil, harf `A–H` aralığında değil, rakam `1–8` aralığında değil.

**Gemi yerleştirme.** Rastgele seçim + doğrulama: seçilen başlangıç noktası ve yön için tüm kareler tahta içinde mi ve boş mu kontrol edilir; değilse yeni değerlerle tekrar denenir. Sonsuz döngüye karşı deneme sınırı konulması düşünülmektedir.

**Bilgisayar stratejisi.** İlk sürümde rastgele ve tekrarsız atış. Atılan kareler bir kümede tutulur, böylece aynı kareye iki kez ateş edilmez. Nice-to-have olarak isabet sonrası komşu karelere öncelik verilecektir.

**Neden üç modül?** Sorumlulukların ayrılması: tahta kuralları, bilgisayar kararı ve oyun akışı ayrı dosyalarda durur. Bir değişiklik yalnızca ilgili dosyayı etkiler ve her dosya tek başına anlatılabilir.

## 9. Çalıştırma

> Kodlama tamamlandığında geçerli olacaktır.

Gereksinim: Python 3 (harici paket gerekmez).

```bash
git clone <repo-adresi>
cd radarzero
python main.py
```

Oyunda koordinatı harf + rakam olarak girin (ör. `C4`).

## 10. Test Planı

Standart Python ile manuel ve (isteğe bağlı) `unittest` ile test edilecek senaryolar:

| Alan | Senaryo |
|---|---|
| `parse_coordinate` | `"A1"`, `"H8"` geçerli; `"I1"`, `"A9"`, `"A"`, `""`, `"11"` geçersiz; küçük harf (`"b4"`) davranışı |
| `place_ships_randomly` | Tüm gemiler tahta içinde, çakışma yok, gemi kare sayısı doğru |
| `shoot` | Iska, isabet, batma ve aynı kareye tekrar atış doğru sonuç döndürüyor |
| `all_sunk` | Başta `False`, son gemi batınca `True` |
| `choose_shot` | 64 çağrıda 64 farklı kare, tekrar yok |
| Oyun akışı | Oyuncunun kazandığı ve bilgisayarın kazandığı tur sonları |

## 11. Yol Haritası

> Hafta numaraları planlanan hedeflerdir.

| Hafta | Hedef |
|---|---|
| 10 | Repo ve README iskeleti. `board.py`: tahta, `draw()` ve rastgele gemi yerleşimi. `parse_coordinate()`. |
| 12 | `shoot()`, `all_sunk()`, `choose_shot()` ve oyun döngüsü. İnsan vs. Bilgisayar modunda oynanabilir ilk sürüm. |
| 14 | Hata durumları ve testler. Rapor hazırlığı. Süre kalırsa akıllı atış ve/veya Pass & Play. |
| 15 | Son kontroller, README'nin tamamlanması, sunum ve teslim. |

## 12. Geliştirme Süreci

- Küçük ve açıklayıcı commit'ler kullanılır.
- Her modülün bir birincil sorumlusu vardır; bir özellik bitince diğer kişi kodu inceler.
- Yapay zekâ desteği ders kuralları çerçevesinde kullanılabilir; kod kopyala-yapıştır yapılmaz ve kullanım kaydı tutulur.

## 13. Ekip

İki kişilik grup:

| Kişi | Odak |
|---|---|
| Kişi 1 | `board.py` |
| Kişi 2 | `computer.py`, `main.py` |

Her iki üye de projenin tamamına hâkimdir ve birbirini destekler.
