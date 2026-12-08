# Lügat — İngilizce ⇄ Türkçe Sözlük

Reklamsız, hızlı, telefona uygulama gibi kurulabilen (PWA) İngilizce-Türkçe / Türkçe-İngilizce sözlük.
Sunucu, derleme adımı ya da API anahtarı gerektirmez; sadece statik dosyalardan oluşur, GitHub Pages'te ücretsiz çalışır.

## Özellikler

- **EN→TR, TR→EN ve otomatik dil algılama** (hem İngilizce hem Türkçe olan kelimelerde iki sekme, ör. *can*)
- **Anlamlarına göre Türkçe karşılıklar** (Wiktionary çeviri tablolarından, sözcük türüne göre gruplu)
- **İngilizce tanımlar ve örnek cümleler**, her tanım için tek dokunuşla Türkçesi
- **UK / US telaffuz**: gerçek ses kayıtları, yoksa tarayıcının sesli okuması; IPA gösterimi
- **Eş ve zıt anlamlılar**; tanımlardaki kelimelere dokunarak gezinme
- **İfade ve cümle çevirisi** (ör. *I am looking forward to seeing you*)
- **Otomatik tamamlama**, klavyeyle gezinme, `/` kısayolu, sesle arama (destekleyen tarayıcılarda)
- **Kaydedilenler, geçmiş, kelime kartları (flashcard)**
- **Günün kelimesi**, açık/koyu tema
- **Çevrimdışı**: uygulama ve daha önce aranan kelimeler internet olmadan açılır

## Veri kaynakları

| Kaynak | Kullanım | Lisans |
| --- | --- | --- |
| [Wiktionary](https://en.wiktionary.org) | Türkçe çeviri tabloları, İngilizce ve Türkçe kelime tanımları | CC BY-SA 4.0 |
| [Free Dictionary API](https://dictionaryapi.dev) | IPA, UK/US ses kayıtları, eş/zıt anlamlılar | CC BY-SA |
| [Datamuse](https://www.datamuse.com/api/) | İngilizce otomatik tamamlama | Ücretsiz |
| [MyMemory](https://mymemory.translated.net) | İfade/cümle çevirisi, yedek çeviri | Ücretsiz (anonim: günde ~5000 karakter/IP) |

> MyMemory günlük sınırı yetmezse `js/api.js` içindeki `machineTranslate` fonksiyonunda URL'ye
> `&de=eposta@adresin.com` eklemek sınırı günde 50.000 karaktere çıkarır.

## Yerelde çalıştırma

Service worker yüzünden dosyayı doğrudan açmak yerine küçük bir sunucu kullan:

```bash
python3 -m http.server 8000
```

Sonra tarayıcıda `http://localhost:8000` adresini aç.

## GitHub Pages'e yükleme

1. GitHub'da yeni bir depo oluştur (ör. `lugat`).
2. Bu klasörde:

```bash
git init && git add . && git commit -m "Lügat sözlük"
```

```bash
git branch -M main && git remote add origin https://github.com/KULLANICI_ADIN/lugat.git && git push -u origin main
```

3. Depoda **Settings → Pages → Build and deployment → Source: Deploy from a branch**, branch `main`, klasör `/ (root)` seç, kaydet.
4. Birkaç dakika sonra site `https://KULLANICI_ADIN.github.io/lugat/` adresinde yayında olur.

## Telefona uygulama olarak kurma

- **Android (Chrome):** siteyi aç → menü (⋮) → **Uygulamayı yükle / Ana ekrana ekle**
- **iPhone (Safari):** siteyi aç → Paylaş → **Ana Ekrana Ekle**

Uygulama tam ekran açılır ve kendi simgesiyle görünür.

## Güncelleme yaparken

Dosyaları değiştirdikten sonra `sw.js` içindeki `VERSION` değerini artır (`v1` → `v2`);
böylece kullanıcıların telefonundaki önbellek yeni sürüme geçer.

## Dosya yapısı

```
index.html             Uygulama kabuğu
css/style.css          Tasarım (açık/koyu tema)
js/app.js              Arayüz, yönlendirme, kaydedilenler, kartlar
js/api.js              Sözlük kaynakları ve Wiktionary ayrıştırıcı
js/words.js            Günün kelimesi listesi
sw.js                  Çevrimdışı önbellek (service worker)
manifest.webmanifest   PWA tanımı
icons/                 Uygulama simgeleri
```
