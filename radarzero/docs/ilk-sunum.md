# RadarZero — İlk Sunum

## 1. Proje özeti

RadarZero, terminalde oynanan 8×8'lik bir Amiral Battı oyunudur. Oyuncu koordinat girerek bilgisayarın gizli filosunu arar; bilgisayar da oyuncunun tahtasına ateş eder. Rakip filonun tamamını ilk batıran kazanır.

- Dil: Python 3, yalnızca standart kütüphane (`random`, `re`, `os`, `sys`, `unittest`)
- Arayüz: metin tabanlı terminal; grafik arayüz, veritabanı ve harici paket yok

## 2. Mimari

```text
main.py
  ├── board.py
  └── computer.py
```

| Modül | Sorumluluk | Ana arayüz |
|---|---|---|
| `board.py` | Gemi yerleşimi, atış, batma kontrolü, tahtanın çizimi | `place_ships_randomly()`, `shoot(row, col)`, `all_sunk()`, `draw(show_ships)` |
| `computer.py` | Bilgisayarın tekrarsız atış seçimi | `choose_shot(size)` |
| `main.py` | Koordinat ayrıştırma, kullanıcı girişi, tur akışı, ekran düzeni | `parse_coordinate(text)`, `ask_player_shot()`, `play_game(...)`, `main()` |

## 3. Tasarım kararları

1. **Tek yönlü bağımlılık.** `board.py` ve `computer.py` birbirini tanımaz; böylece her modül ayrı test edilebilir. Bilgisayar tahtaya bakmaz, sadece `size` alır — hile yapamaz.
2. **Sonuç sabitleri.** `shoot()` düz metin yerine `MISS`, `HIT`, `SUNK`, `ALREADY_SHOT` sabitlerinden birini döndürür; yazım hatası riski azalır.
3. **Sınırlı deneme.** Rastgele yerleşimde her gemiye en fazla 1000 deneme hakkı verilir; yerleşemezse `RuntimeError` fırlatılır, sonsuz döngü olmaz.
4. **Küme ile tekrar önleme.** Bilgisayar attığı kareleri bir `set` içinde tutar; 64 atışta 64 farklı kare garanti edilir.
5. **Girdi fonksiyonunun dışarıdan verilmesi.** `play_game()` atış koordinatını bir fonksiyondan alır. Gerçek oyunda bu fonksiyon `input()` kullanır; testlerde hazır bir liste kullanılır. Böylece kazanma durumları klavye olmadan test edilir.
6. **Küçük harf kabulü.** `b4` girdisi `B4` gibi işlenir; baştaki/sondaki boşluklar yok sayılır.
7. **Görünüm ve mantık ayrımı.** Tüm yazdırma `main.py` içindeki `Screen` sınıfından geçer; oyun kuralları renk veya çerçeve kodu içermez.
8. **Güvenli renk.** Renkler yalnızca gerçek bir terminalde açılır; `--no-color`, `NO_COLOR` veya yönlendirilmiş çıktıda düz metne düşülür. Kutu çizim karakterlerini gösteremeyen terminallerde ASCII çerçeve kullanılır (`--ascii` ile de seçilebilir).

## 4. Görsel dil

- Yeşil radar çerçevesi, iki tahta yan yana: **SENİN FİLON** ve **DÜŞMAN RADARI**
- Renkler: deniz mavi, gemi beyaz, isabet kırmızı, ıska sarı, batık gemi kırmızı zemin
- Her tahtanın altında kalan gemi göstergesi (`Filo ■■■□ 3/4`)
- "SON ATIŞLAR" bölümü ve `TUR n · SIRA SENDE` sıra çizgisi
- Sonuç ekranında düşman gemileri açılır; ZAFER / YENİLGİ kutusu ve isabet oranı

## 5. Test planı (unittest, 26 test)

| Alan | Kontroller |
|---|---|
| Koordinat | `A1`, `H8`, `b4` geçerli; `I1`, `A9`, `A`, boş, `11`, `A10` geçersiz |
| Yerleşim | 200 farklı tohumda sınır içi, çakışmasız, doğru uzunluk; deneme sınırı |
| Atış | ıska, isabet, batma, aynı kareye tekrar atış, tahta dışı atış |
| `all_sunk()` | başta `False`, son gemi batınca `True` |
| Bilgisayar | 64 çağrıda 64 farklı kare |
| Oyun akışı | oyuncu kazanır, bilgisayar kazanır, aynı turda önce oyuncu kazanır, çıkış |

## 6. Sonraki adımlar

- Bilgisayar için "avcı modu": isabetten sonra komşu karelere ateş etme
- Oyuncunun gemilerini elle yerleştirebilmesi
- Zorluk seviyesi seçimi
