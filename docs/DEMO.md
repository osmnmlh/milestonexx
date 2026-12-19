# MileStoneX · Monad testnet rehearsal

## Kurulum

**Mevcut projeleri tekrar oluşturmayın.** [Dağıtım kayıtları](../README.md#monad-testnet--chain-10143) ile adresleri karşılaştırın. Yerel sunucuda [MileStoneX A](http://127.0.0.1:3074/demo/0xD4B042cf38dcE11cc6Ed9a621C2BA76d5Ae9b693) veya [MileStoneX B](http://127.0.0.1:3074/demo/0xB7fB964D01Bf815975C9932C87705060a9929783) sayfasını doğrudan açabilirsiniz. 19 Aralık 2026 tarihinde Türkiye saatiyle A için 15:33:02, B için 15:50:29 son fonlama zamanıdır. Kurucu çalışmayı başlatırsa fonlama daha erken kapanır. Bu iki projede zincire rapor yazma devre dışıdır. Aşağıdaki oluşturma adımları sadece yeni kurulumlar içindir.

1. Kökte `git submodule update --init` çalıştırın. `contracts` altında `forge build`, `forge test -vv` ve `node script/preflight.mjs` ile derlemeyi, testleri ve ağ kimliğini doğrulayın. Genel RPC kota sınırına takılırsa `MONAD_TESTNET_RPC` ile alternatif bir testnet RPC seçin.
2. `apps/web` altında `npm ci` çalıştırın. Web derlemesinden önce gerekirse `NEXT_PUBLIC_RPC_URL` ve `NEXT_PUBLIC_AI_REVIEW_URL` ayarlayın. Yerel MetaMask sayfası için PowerShell'de aşağıdaki komutları kullanın.

```powershell
npm.cmd run build
$env:LOCAL_DEMO = "1"
npm.cmd run start -- --hostname 127.0.0.1 --port 3074
```

3. MetaMask bulunan tarayıcıda http://127.0.0.1:3074/demo adresini açın. Monad Testnet (10143) üzerinde ayrı bir test hesabını kurucu seçin. Kurulumda imzalanacak üç işlem factory, MileStoneX A ve MileStoneX B oluşturur. Hiçbirinde MON yatırılmaz. Gas ödenir. Her imzadan önce ağı, cüzdanı ve ücreti inceleyin. Makbuzu bekleyin. Aynı tarayıcı profilinde aynı kurucu hesabıyla devam edin.
4. Zincirde AI özeti gösterilecekse ilk proje oluşturulmadan önce ayrı bir rapor yayımlayıcı adresi girin. Boş bırakmak o proje için özeti zincire yazmayı kalıcı olarak kapatır. Kurulum ekranındaki bağlantıları, adresleri ve makbuzları kaydedin.

## A ve B senaryoları

A projesini kayıt için boş bırakın. B projesinde üç ayrı test hesabı kullanın. İki yatırımcı aynı proje bağlantısını açar. Teklifler yatırım değildir. Her teklifi kurucu yatırımcı adresiyle kontrol edip kabul eder. Yatırımcı sonra tam tutarı yatırır.

| Hesap | Faz 1 | Faz 2 | Faz 3 | Toplam test MON | Hak birimi |
|---|---:|---:|---:|---:|---:|
| Yatırımcı 1 | 0.012 | 0.024 | 0.024 | 0.060 | 600 |
| Yatırımcı 2 | 0.008 | 0.016 | 0.016 | 0.040 | 400 |

- İki makbuzdan sonra kurucu fonlamayı kapatır ve ilk faz için gerçek bir commit bağlantısı sunar. İnceleme 120 saniye sürer. Rapor mevcutsa yalnızca danışmanlık sağlar. Rapor yoksa kanıt elle incelenir.
- İki yatırımcı da onaylar. Ödeme eşiği 0.012 MON'dur. Her onaylı yatırımcı kendi ekranından kurucuya aktarımı tetikleyebilir. Kurucu da yatırımcının adresini seçerek bunu yapabilir.
- 120 saniye dolunca fazı sonuçlandırın. İkinci faz kanıtını sunun. Yatırımcı 2 reddeder ve ayrı iade işlemiyle 0.032 MON alır. Önceden kazanılan 80 birim korunur. Yatırımcı 1'in 0.024 MON onayı eşiğe ulaşmaya yeter.
- Aynı yatırımcıyla son fazı tamamlayın. Beklenen toplam ödeme 0.068 MON, iade 0.032 MON, kesinti sıfır. Bunlar yerel test beklentileridir. Gerçek işlem kimliklerini kayıt sırasında doğrulayın.
- A projesinde tüm fazlar için onay ve ödeme gösterin. 120 saniyelik inceleme pencerelerini videoda zaman atlamasıyla belirtin. Kayıt süresi üç dakika olsa da gerçek üç aşamalı akış en az altı dakika sürer.

## B projesinin zincir kopyasında hızlı prova

`contracts` klasöründe PowerShell ile çalıştırın. Arşiv RPC'si üzerinden 89489247 numaralı bloktaki gerçek kontratlar okunur. Fonlar, roller ve zaman ilerlemesi yalnızca yerel Foundry ortamında simüle edilir. İmza gerekmez. Ortam değişkeni tanımlı değilse bu test atlanır.

```powershell
$env:DEMO_FORK_RPC = "https://monad-testnet.drpc.org"
forge test --match-contract DemoBTest -vv
```

İkinci fazdaki ret ve iade sonrasında toplam 0,044 MON ödenmiş, 0,032 MON iade edilmiş ve üçüncü faz için 0,024 MON kalmış olmalıdır. İkinci yatırımcının 80 birimi korunur. A kampanyasına dokunulmaz. Bu prova canlı testnet üzerinde fonlama yapmaz.

## Teslim kontrolü

Yalnızca zincirde doğrulanan işlem ve adresleri paylaşın. AI yoksa bunu açıkça belirtin. Proje hakları test birimleridir. Videoda teklif, kabul, yatırma, bireysel onay, ödemeyle hak kazanımı, kesintisiz iade ve kalan yatırımcının devamını gösterin. Gizli anahtar, servis anahtarı veya kurtarma kelimesi görüntülemeyin.
