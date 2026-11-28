<div align="center">

<p><img src="./assets/demo/amadeus-header-layered.png" width="1100" alt="Amadeus — Masaüstü Etkileşimi İçin Gerçek Zamanlı Çok Modlu Yapay Zeka Ajanı. Nötr siyaha yakın arka plan üzerinde sıcak beyaz nokta vuruşlu kelime işareti ve kızıl-turuncu saçlı anime karakteri."/></p>

<p><picture>
  <source media="(max-width: 600px)" srcset="./assets/header-strip.en.mobile.svg"/>
  <img src="./assets/header-strip.en.svg" width="1100" alt="TALK Kesilebilir ses · EMBODY Konuşmayla senkronize varlık · ACT Yetkilendirilmiş yürütme · CONTROL Devam et ve devral"/>
</picture></p>

<p>
  <a href="https://www.bilibili.com/video/BV1783G6hEYY/"><img src="https://img.shields.io/badge/demo-Bilibili-b94b43?labelColor=191a1d&amp;logo=bilibili&amp;logoColor=e8e2d4" alt="Bilibili demosu"/></a>
  <a href="#mimari"><img src="https://img.shields.io/badge/architecture-current-444449?labelColor=191a1d" alt="Güncel mimari"/></a>
  <a href="./docs/alpha-0.18.0-alpha.1.md"><img src="https://img.shields.io/badge/version-0.18_Alpha_1_candidate-b94b43?labelColor=191a1d" alt="0.18 Alpha 1 adayı"/></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/license-AGPL--3.0-444449?labelColor=191a1d" alt="AGPL-3.0 lisansı"/></a>
  <br/>
  <a href="#hızlı-başlangıç"><img src="https://img.shields.io/badge/Windows-reference-444449?labelColor=191a1d" alt="Windows — referans platform"/></a>
  <a href="#hızlı-başlangıç"><img src="https://img.shields.io/badge/macOS-MPS-444449?labelColor=191a1d" alt="macOS — Apple Silicon MPS (T4 build mps)"/></a>
  <a href="#linux"><img src="https://img.shields.io/badge/Linux-verified-444449?labelColor=191a1d" alt="Linux — gerçek donanımda doğrulandı"/></a>
</p>

<p><a href="./README.md">English</a> · <a href="./README_ZH.md">简体中文</a> · <strong>Türkçe</strong></p>

<p>
  <sub><strong>Yerel modeller:</strong> <a href="./docs/install_profiles.md">NVIDIA CUDA cu124</a> &nbsp;·&nbsp; <a href="./tools/rocm_sidecar/README.md">AMD ROCm / Windows (deneysel)</a> &nbsp;·&nbsp; <a href="./docs/torch27_candidates.md">Apple MPS</a></sub>
  <br/>
  <sub><a href="#hızlı-başlangıç">Hızlı başlangıç</a> &nbsp;·&nbsp; <a href="https://code-amadeus.github.io/">Web sitesi ve kaynaklar</a> &nbsp;·&nbsp; <a href="./docs/install_profiles.md">Kurulum profilleri</a> &nbsp;·&nbsp; <a href="#geliştirme-ve-katkı">Katkıda bulun</a></sub>
</p>

</div>

Amadeus, sesi, karakter varlığını ve Agent çalışmalarını tek bir arayüzde bir araya getiren **gerçek zamanlı çok modlu bir masaüstü ajanıdır**. Doğal bir şekilde konuşun veya yazın, görevleri uzman Provider'lara devredin ve görünür ilerleme, izin istekleri ve devam etme veya devralma kontrolleri aracılığıyla sürece dahil kalın.

Masaüstü uygulaması ve Host yerel olarak çalışır; uzak servisler veya yerel çıkarım model yapılandırması üzerinden seçilir. Karakter paketleri isteğe bağlıdır: Chat ve Work bunlar olmadan da kullanılabilir.

## Amadeus neyi çözmeye çalışıyor

Sesli asistanlar, masaüstü karakterleri ve yürütme ajanları genellikle farklı
pencerelerde yaşar: biri sohbet eder, biri sahne performansı sergiler, bir diğeri
ise terminalde veya tarayıcıda çalışır. Uzun bir görev başladığında neler olduğunu,
hangi iznin gerektiğini veya bir arızadan sonra işin kurtarılıp kurtarılamayacağını
görmek zordur.

Amadeus bu deneyimleri tek bir döngüde birleştirir:

1. **Talk — doğal iletişim:** üretim, sentez ve fiziksel oynatma boyunca kesintiye uğratılabilir şekilde konuşun veya yazın.
2. **Embody — ajanı görünür kılın:** ses, altyazılar, dudak senkronizasyonu, ifade ve sahne davranışı tek bir oynatma zaman çizelgesini paylaşır.
3. **Act — gerçek işleri devredin:** ana rol, her aracı doğrudan almak yerine kayıtlı Work Provider'lara görev devreder.
4. **Control — kontrolü elinizde tutun:** Project'ler, Draft'lar, Artifact'ler, ilerleme, izinler, diff'ler ve sonuçlar görünür ve kurtarılabilir kalır.

Karakter iletişim kurar ve anlatır, uzman Provider'lar yürütür ve Host kimlik,
durum, izinler, kalıcılık ve kurtarma süreçlerinin sahibi olur.

> [!IMPORTANT]
> Bu depo derlenebilir, çalıştırılabilir kaynak kod içerir. Bu dal bir kaynak
> önizlemesi olan **0.18 Alpha 1** sürümünü hedefler. [Alpha kılavuzu](docs/alpha-0.18.0-alpha.1.md)
> Eidema bağımlılığını ve iki isteğe bağlı bellek ayarını açıklar.
> Amadeus birinci taraf kodu
> [GNU Affero General Public License v3.0 (AGPL-3.0)](LICENSE) altında açık kaynaklıdır.
> Üçüncü taraf kodlar ve harici varlıklar kendi koşullarını korur.
>
> **Önce çalıştırmak mı istiyorsunuz?** [Hızlı başlangıç](#hızlı-başlangıç) bölümüne bakın.
> Giriş için [Amadeus neyi çözmeye çalışıyor](#amadeus-neyi-çözmeye-çalışıyor) bölümüyle başlayın.

## Demo öne çıkanları

[![Görev durumu, akış sonuçları ve karakter sahnesinin bir arada göründüğü Amadeus Provider çalışma alanı](./assets/demo/provider-runtime.jpg)](https://www.bilibili.com/video/BV1783G6hEYY/)

10 dakikalık tam demoyu izlemek için görsele tıklayın.

| Gerçek zamanlı sohbet ve performans | Sahneye duyarlı çalışma durumu |
|---|---|
| ![Karakterin senkronize altyazılarla gerçek zamanlı sesli sohbette konuşması](./assets/demo/conversation.jpg) | ![Karakterin çalışma sahnesine geçip Provider'ın araştırma sonucunu bildirmesi](./assets/demo/scene-runtime.jpg) |
| Ses, altyazılar, dudak senkronizasyonu ve ifade gerçek oynatmayı takip eder. | Arka plan çalışmaları karakter davranışını, sahne durumunu ve sonuç anlatımını yönlendirir. |

Video gerçek zamanlı sesi, karakter performansını, masaüstü sahnelerini,
Browser / OpenClaw görevlerini ve bir makale araştırma akışını gösterir. Masaüstü
arayüzü, Provider entegrasyonu ve varlık sınırları gelişmeye devam ettiği için
video piksel düzeyinde birebir kurulum önizlemesi değil, bir ürün kesitidir.

> [!NOTE]
> Üst bilgi bir marka illüstrasyonudur; demo ekran görüntüleri prototipi gösterir.
> Üst bilgideki veya demodaki karakterler, sahneler, sesler ve diğer üçüncü taraf
> materyaller Amadeus kod lisansı tarafından hak tanınan öğeler değildir. Açık kaynak;
> yeniden dağıtım hakları doğrulanmamış karakter paketlerini, model ağırlıklarını,
> referans sesleri veya üretim ara dosyalarını içermez.

## Güncel yetenekler

| Alan | Güncel açık kaynak |
|---|---|
| **Kesilebilir gerçek zamanlı sohbet** | Paylaşılan mikrofon yaşam döngüsü, bağımsız Wake / Conversation ASR, iki aşamalı uç nokta algılama, AEC / barge-in ve LLM, TTS ile fiziksel oynatma boyunca kesinti. |
| **Uzak Main Chat ve yerel ses** | DeepSeek V4 Flash Main Chat; Qwen3-ASR / SenseVoice; gömülü GPT-SoVITS akış sentezi (varsayılan olarak v3, isteğe bağlı deneysel v2Pro), kesintisiz oynatma ve eşleşen PCM pencerelerinden önce yayınlanan ağız değerleri. |
| **Karakter ve masaüstü sunumu** | SpriteForge grafik durumu, KTX2/PixiJS çalışma zamanı, altyazı, dudak senkronizasyonu ve duygu zamanlaması; Chat, Work ve headless başlangıç karakter paketi olmadan da kullanılabilir. |
| **Provider Runtime** | Günlük görevler için [yerel RPC üzerinden Pi](docs/pi-rpc-provider.md), karmaşık kodlama için Codex App Server / Direct Codex, yönetilen sayfalar için Browser ve isteğe bağlı OpenClaw. Claude CLI planlanan gelecekteki doğrudan Provider'dır. |
| **Dayanıklı Work kontrol düzlemi** | Project'ler, varsayılan Draft'lar, WorkItem'lar / Attempt'ler, Continue / Retry, yeniden başlatma kurtarması, izinler, Artifact Registry ve yapılandırılmış diff'ler. |
| **Work ve Chat onay seçenekleri** | Varsayılan olarak çağrı başına onay; mevcut Work için geri alınabilir tam çağrılı Pi MCP izinleri ve izin verilen Work ile Cooperative sohbet isteklerini otomatik onaylamak için açık kalıcı anahtar. Reddetme politikaları ve salt okunur sınırlar geçerliliğini korur; otomatik kararlar gönderimden önce işlenmiş Host izin kayıtları gerektirir. [Onay ayrıntıları](docs/mcp_environment.md#pi-tool-approvals). |
| **Artifact'ler ve AUIP** | Bir Work Artifact'i önizlenebilir, açılabilir veya sınırlı bir AUIP AppSession olarak bağlanabilir; böylece Amadeus anlatımı yürütme yetkisine dönüştürmeden onunla etkileşime girebilir. |
| **Birleşik ayarlar** | Modeller, Ses, Provider'lar/MCP, görsellik, karakter paketi durumu ve sohbet görünümü Electron Settings üzerinden yönetilir. |

MCP ve Skills, bir Host kayıt defterini paylaşsalar bile uyumlu Provider yetenekleri
olarak kalır; **Main Chat doğrudan MCP araçlarını çağıramaz**. Uzak DeepSeek Main
Chat temel çizgisidir; uzak ASR/TTS açık uyumluluk yolları olarak kalır. Yerel bir
ses hatası asla sessizce veri yüklemez veya ikinci bir ücretli istek oluşturmaz.

## Depo haritası

```text
electron/       Electron main, preload, React renderer ve Settings
server/         kimliği doğrulanmış yerel arka uç, Host kontrol düzlemi ve AUIP
core/           Main Chat çalışma zamanı ve oturum entegrasyonu
agent_host/     Provider sözleşmeleri, bağdaştırıcılar, Work kimliği ve yetenekler
asr/            Conversation / Wake tanıma arka uçları
tts/            sentez arka uçları, cümle ardışık düzeni, oynatma ve ağız sinyali
render/         SpriteForge çalışma zamanı bağdaştırıcısı ve PixiJS işleyicisi
wallpaper/      Electron/Lively barındırıcıları ve Win32 masaüstü yerleşimi
vn_player/      deneysel VN Player entegrasyonu
assets/         Git'e ait arayüz varlıkları ve harici çalışma zamanı varlık hedefleri
release/        açık kaynak seçimi, köken (provenance) ve deterministik arşiv politikası
config/         başlangıç ayrıştırması, config/catalog/ içinde paylaşılan bildirimler, durum G/Ç
llm/            model istemcileri, aktarımlar ve karakter istemi bileşimi
characters/     yerleşik karakter tanımları
sdk/            AUIP entegrasyon kütüphaneleri
schemas/        makine tarafından okunabilir protokol ve paket sözleşmeleri
examples/       harici uygulama ve entegrasyon örnekleri
skills/         Provider kapsamındaki yazım yönergeleri
tools/          bakım ve kabul giriş noktaları (bkz. tools/README.md)
tests/          deterministik ürün ve sınır sözleşmeleri
docs/           kurulum kılavuzları, sözleşmeler ve tarihli mühendislik kanıtları
architecture/   mimari kaynakları ve üretilen görünümler
scripts/        platform başlatma ve kurulum yardımcıları
local_tts_infer.py  tts/ tarafından kullanılan GPT-SoVITS çıkarım entegrasyonu
```

`main.py` bir uygulama giriş noktası değildir; kullanımdan kaldırma bildirimi yazdırır.
Python giriş noktası `uv run --locked --no-sync python -m server.app --port 17777`,
masaüstü giriş noktası ise Windows'ta `run_electron_utf8.bat` veya macOS'ta
`electron/` dizininden `npm run electron:dev` komutudur. Her ikisi de `.venv`
ortamını otomatik keşfeder; platformunuzda desteklenen bir kurulum profili seçin.

## Mimari

[![Güncel Amadeus mimarisi: Host yetkisi, Work Provider'ları, Provider kapsamlı MCP/Skills, AUIP AppSession'lar, ses ve SpriteForge sunumu](./assets/architecture-overview-crt.svg)](./assets/architecture-overview-crt.svg)

Bellek çalışma zamanı bağımsız Eidema SDK'sını kullanır. Alpha sürümü yerel bellek
depolamayı, açık geri çağırmayı ve inceleme panelli isteğe bağlı arka plan
oluşturmayı entegre eder. Ayrı olarak indirilen Jina ONNX Q4 ağırlıkları
[CC-BY-NC-4.0](https://huggingface.co/jinaai/jina-embeddings-v5-text-nano-retrieval/blob/ac5d898c8d382b17167c33e5c8af644a3519b47d/README.md)
lisansını kullanır. Persona güncellemeleri yol haritasında kalmaya devam etmektedir.

Üç ayrım kasıtlıdır:

- Main Chat, Work Provider'ları ve AUIP uygulamaları ayrı yetki alanlarıdır.
- Paylaşılan bir MCP/Skill kayıt defteri bu yetenekleri doğrudan Main Chat'e açmaz.
- Artifact'ler, kimlik, izin ve makbuzlar Host tarafından doğrulanan gerçeklerdir; model anlatımı bunların yerini alamaz.

Codex şu anda kullanımdan kaldırılan Locus ağ geçidi olmadan App Server veya Direct
aktarımı üzerinden bağlanır. Claude CLI daha sonra Locus'u geri getirmek yerine
bağımsız bir doğrudan Provider olarak aynı sınıra katılacaktır.

## AUIP uygulama oturumları

AUIP, Amadeus'un işbirlikçi uygulama protokolüdür. Bir Provider, MCP veya Main Chat
araç sistemi değildir. Farklı bir sorunu çözer: Work çalıştırılabilir bir Artifact
oluşturduğunda, Amadeus Host yetkisini koruyarak bu uygulamayla işbirliği yapmaya
nasıl devam edebilir?

```text
doğrulanmış Work Artifact
  -> Host kısa ömürlü bir bağlama bileti hazırlar
  -> uygulama bildirilen durum/olay/eylemleri kaydeder
  -> sınırlı AppSession
  -> karakter kapsamlı projeksiyon ve eylem makbuzları alır
```

- Bilet mevcut Session'ı, değişmez bir Artifact referansını ve bir TTL'yi bağlar. Uygulama rastgele bir yol yerine bir Artifact id gönderir.
- Host çalışma alanı sahipliğini, türü, özeti (digest) ve başlatma girişini doğrular; AppSession kimliğine, revizyonuna ve eylem yetkisine sahiptir.
- Uygulama yalnızca bildirilen durumu ve anlamsal olayları yayınlayabilir ve yalnızca bildirilen, yetkilendirilmiş tipli eylemleri alabilir.
- AUIP `work.*`, `provider.*`, `tts.*`, rastgele dosya sistemi veya başka bir Session yetkisi vermez.
- Bağlantı kesilmeleri görünür duruma dönüşür ve eski uygulama durumuna karşı devam etmek yerine bekleyen eylemleri geçersiz kılar.

Deneysel şema `amadeus.auip/v0` şeklindedir. Protokol uygulaması,
[Web SDK](sdk/auip-web/), [Managed Core](sdk/auip-core/), uygulama örnekleri ve
entegrasyon testleri bu depoda yer alır. Bkz.
[AUIP uygulama oturumları](docs/auip_application_sessions.md).
[Code-Amadeus/AUIP](https://github.com/Code-Amadeus/AUIP) güncel protokolü,
herkese açık uygulama giriş noktalarını ve gelecekteki SDK sürüm ölçütlerini belgeler;
ayrı sürümlendirilmiş bir SDK ve bağımsız uyumluluk paketi henüz yayınlanmamıştır.

## Hızlı başlangıç

Bağımlılıklar dört yetenek katmanında gruplanır. Minimal T1 kurulumuyla başlayın,
ardından ihtiyacınız olan katmanları ekleyin. Bir katman (tier) önerilen bir kurulum
ön ayarıdır: her biri bir altındakinin kesin üst kümesidir ve extra'ların kendisi
bunu kodlar (`vad`, `voice`'ı içerir; her `local-<build>`, `vad`'ı içerir). Platformlar
sınırlandırılmamıştır; aşağıdaki tablo yalnızca platform başına bir katman ve derleme
önerir. Terminoloji [katman ve derleme taksonomisi](TIER_TAXONOMY.md) ile sabitlenmiştir.

Tüm profiller [uv](https://docs.astral.sh/uv/) ve Python 3.12 kullanır; CI uv 0.12.8 sürümünü sabitler.

Linux kullanıcıları aşağıdaki [Linux](#linux) bölümüyle başlamalıdır.

| Katman | Yetenek | Kurulum |
|---|---|---|
| T1 core | Metin Sohbeti, Work, Provider'lar ve karakter işleme | `uv sync --locked` |
| T2 voice | Uzak TTS, oynatma, dudak senkronizasyonu, mikrofon ve uzak ASR | `uv sync --locked --extra voice` |
| T3 vad | Karakter konuşurken gerçek zamanlı kesme | `uv sync --locked --extra vad --extra torch-cpu` |
| T4 embedded | Yerel GPT-SoVITS, Qwen3 ASR ve uyandırma kelimesi | `uv sync --locked --extra local-<build>` |

T3 ve T4, katmandan bağımsız olarak seçilen bir Torch **derlemesi (build)** gerektirir:
T3 için `torch-cpu`, T4 için ise `local-cpu`, `local-cu124`, `local-cu128`, `local-mps`
ve `local-rocm` seçeneklerinden biri. Varsayılan T1 ve T2 ön ayarları Torch içermez;
`torch-cpu` ile `rag` gibi isteğe bağlı extra'lar yine de Torch ekleyebilir.
`voice` ve `vad` adlarını da içeren uzun komutlar geçerliliğini korur ve aynı ortamı
seçer. İsteğe bağlı karakter RAG'ı, kullandığınız komuta yerel gömme/Torch bağımlılıkları ekler.

| Platform | Önerilen | Ayrıca kurulabilir | Notlar |
|---|---|---|---|
| Windows + NVIDIA | T4 `local-cu124` (referans) | `local-cu128` (deneysel), `local-cpu` | Tam yerel yığın kabulüne sahip tek platform |
| Windows + AMD (AMD'nin resmi destek matrisindeki kartlar) | T4 `local-rocm` (deneysel) | `local-cpu` | Doğrulama giriş noktaları `tools/rocm_sidecar/` altında; aynı `uv.lock` ve `.venv` |
| Linux x86_64 + NVIDIA | T4 `local-cu128` (deneysel) | `local-cpu` | Kaynak dağıtımı gerçek donanımda doğrulandı; GPU model yeterliliği bekleniyor |
| macOS Apple Silicon | T4 `local-mps` (deneysel) | `local-cpu` (aynı wheel) | Yerel TTS MPS üzerinde çalışır; yerel ASR CPU'da kalır; uyandırma kelimesi CPU'dadır |
| Uyumlu GPU'su olmayan Windows / Linux | T2 veya T3 | T4 `local-cpu` | Uyandırma kelimesi CPU'da çalışır; yerel TTS/ASR kurulur ancak gerçek zamanlılık vaadi yoktur. `TTS_DEVICE=cpu` ayarlayın, çünkü `auto` macOS dışında `cuda:0` seçer |
| macOS Intel | T2 | — | T3 ve üzeri kurulamaz: sabitlenen Torch 2.7.0'ın macOS x86_64 wheel'ı yoktur |

Her katman **aynı `.venv`** ortamını kullanır. Her seferinde tam hedef yapılandırmayı
verin: `uv sync` kesindir ve belirtilmeyen extra'ların paketlerini kaldırır.
`torch-cpu`, `local-cpu`, `local-cu124`, `local-cu128`, `local-mps` ve `local-rocm`
ikişerli olarak uyumsuzdur; derleme değiştirmek için derleme extra'sını değiştirin.
Bkz. [kurulum profilleri ve geçiş](docs/install_profiles.md).

- Main Chat varsayılan olarak uzak DeepSeek kullanır. llama.cpp kurulum önkoşulu
  değil, [Uyumluluk yolları](#uyumluluk-yolları) altındaki isteğe bağlı bir yerel LLM profilidir.
- VAD olmadan T2, enerji tabanlı uç nokta algılama kullanır. VAD eklemek Silero
  uç nokta algılama ve kesme özelliğini etkinleştirir.
- Windows'ta her katmanı şu komutla doğrulayın:
  `uv run --locked --no-sync python tools/verify_python_environment.py --profile <cpu|voice|vad-cpu>`
  (`ci`, `cpu` için bir takma addır). T4 için `--profile cu124 --require-cuda-device`
  (veya `local-cpu` için `t4-cpu`) kullanın.
  ROCm için `--profile rocm` kullanın, ardından GPU hesaplama sondasını çalıştırın.
  İçe aktarma/derleme kontrolleri gerçek model ve ses cihazı testlerinin yerini almaz.
- Yalnızca metin/headless kullanım için T1 yeterlidir. Arka ucu şu komutla başlatın:
  `uv run --locked --no-sync python -m server.app --port 17777`.
  Katı yalnızca metin profili için `TTS_BACKEND=disabled` ayarlayın ve Wake'i devre dışı bırakın.

### Referans donanım

**T1/T2 (Windows / macOS)**

- CPython **3.12**, uv tarafından yönetilir; sistem Python kurulumu gerekmez
- Node.js **22** (`22.21.1` güncel referanstır)
- GPU gerekmez

**`cu124` derlemesi ile T4 için ek gereksinimler (Windows yerel modeller)**

- CUDA 12.4 uyumlu NVIDIA GPU, **8 GiB VRAM** hedefli
- **En az 16 GiB sistem RAM'i; 32 GiB önerilir**

Tepe bellek yerel ASR/TTS modellerine ve eşzamanlılığa bağlıdır. Hedef, uzak Chat /
yerel ses profilini tanımlar. İsteğe bağlı bir yerel LLM, modeline, nicemlemesine,
bağlamına ve GPU aktarımına göre ek bellek gerektirir.

### Temel ortam (T1/T2, Windows / macOS)

uv'yi Windows'ta `winget install astral-sh.uv` veya macOS'ta `brew install uv` ile
kurun. macOS'ta T2 için önce `brew install portaudio` ile PortAudio'yu kurun;
PyAudio orada kaynaktan derlenir. Her özelliği ve harici önkoşullarını (örneğin
Windows'ta Lively Wallpaper) kapsayan Çince adım adım kılavuzlar [WINDOWS_INSTALL.md](WINDOWS_INSTALL.md),
[MACOS_INSTALL.md](MACOS_INSTALL.md) ve [LINUX_INSTALL.md](LINUX_INSTALL.md) dosyalarındadır.
Önce depoyu klonlayın:

```bash
git clone https://github.com/Code-Amadeus/Amadeus.git
cd Amadeus
```

Platformunuz için ortamı oluşturun. **Windows**'ta:

```bash
uv venv .venv --python 3.12
```

**macOS**'ta yerel VN portresi için onaylanmış uv yönetimli derlemeyi kullanın.
`.venv` zaten varsa önce [yorumlayıcı geçiş talimatlarını](MACOS_INSTALL.md#vn-portrait-tk)
izleyin:

```bash
uv python install 3.12.14
uv venv .venv --python 3.12.14 --managed-python
```

Ardından her iki platformda bir katman seçin:

```bash
uv sync --locked                              # T1 core
uv sync --locked --extra voice                # T2 voice (isteğe bağlı)
```

Ortam adını `.venv` olarak koruyun. Electron yorumlayıcısını otomatik olarak keşfeder
(Windows'ta `Scripts/python.exe`, macOS'ta `bin/python3`), `AMADEUS_PYTHON` geçersiz
kılması gerektirmez.

macOS'ta yerel VN portresini etkinleştirirken grafiksel bir masaüstü oturumunda
`uv run --locked --no-sync python tools/verify_vn_portrait_environment.py` komutunu
çalıştırın. Eski bağımsız Python derlemeleri paket doğrulayıcısını geçebilir ancak
Tk/ImageTk aşamasında başarısız olabilir. Bu ek kontrol headless kullanım için gerekli değildir.

Her iki platformda da Electron ön ucunu derleyin:

```bash
cd electron
npm ci
npm run build
cd ..
```

`npm ci`, varsayılan günlük görev ajanı için Electron'u ve sabitlenmiş Pi çalışma
zamanını kurmak üzere proje postinstall kancasını kullanır. Masaüstü kullanımı için
ayrı bir Pi kurulumu gerekmez. Varsayılan Pi bağlantısı Settings -> Models altında veya
`.env` içinde Main Chat için yapılandırılan aynı `DEEPSEEK_API_KEY` anahtarını yeniden
kullanır; başka bir ajan kurulumu veya oturum açma gerektirmez. Yeniden başlatmanın ardından
arka uç, Pi kullanılabilir olarak duyurulmadan önce sabitlenmiş çalışma zamanını ve seçilen
model kimlik bilgilerini kontrol eder. Headless kurulum, yerel kimlik doğrulama ve özel model
uç noktaları için [Pi yapılandırması](docs/pi-rpc-provider.md) belgesine bakın. Ağ erişiminin
gerektirdiği durumlarda `ELECTRON_MIRROR=https://npmmirror.com/mirrors/electron/` gibi
npm/Electron yansıları yapılandırın.

### Linux

**Linux kaynak dağıtımı gerçek donanımda doğrulanmıştır.** [Aşama 1 Linux CI (#63)](https://github.com/Code-Amadeus/Amadeus/pull/63)
Ubuntu 24.04 üzerinde kilitli T1 + dev kurulumunu, ortam içe aktarmalarını ve modelsiz
bağımlılık kontrollerini, temel sözleşme testlerini, Ruff'ı, mimari görünüm kontrollerini
ve Electron derlemesini geçmiştir. Ayrı bir Voice kaynak derleme işi kilitli kurulumu,
AEC içe aktarımını, paketlenmiş Abseil seçimini ve ilgili sözleşmeleri kontrol eder. CI;
Electron GUI'sini, gerçek ses cihazlarını, VAD/yerel model çıkarımını, Wayland
oturumlarını veya duvar kağıdı entegrasyonunu kapsamaz.
Ek işler cu128 aday kurulumunu, bağımlılıkları ve T3 vad'a geri dönüşleri kontrol eder;
gerçek GPU model çıkarımını onaylamazlar.

Topluluk Arch Linux / Wayland üzerinde masaüstü ve karakter işleme sonuçları bildirmiştir.
Bu raporlar tüm dağıtımlar veya masaüstü ortamları için uyumluluk sağlamaz. Ortam
kayıtları, bilinen sorunlar ve takip çalışmaları için
[Linux takip sorunu #64](https://github.com/Code-Amadeus/Amadeus/issues/64) sayfasına bakın.

Git, [uv](https://docs.astral.sh/uv/) (CI'da `0.12.8`) ve Node.js 22 (CI'da `22.21.1`)
kurun, ardından GPU veya ses paketi gerektirmeyen T1 ile başlayın:

```bash
git clone https://github.com/Code-Amadeus/Amadeus.git
cd Amadeus
uv venv .venv --python 3.12.10
uv sync --locked
cp .env.example .env
```

`.env` dosyasını düzenleyin: `# DEEPSEEK_API_KEY=<your-api-key>` satırının başındaki
`# ` işaretini kaldırın ve `<your-api-key>` yerine anahtarınızı yazarak etkin bir
`DEEPSEEK_API_KEY=...` satırı oluşturun. Kullanılmayan provider'ların anahtarlarını yorum
satırında bırakın. Önce yalnızca metin yolunu denemek için `TTS_BACKEND=disabled` ayarlayın
ve `WAKE_ENABLED=false` tutun. Ortamı proje kök dizininden doğrulayın:

```bash
uv run --locked --no-sync python tools/verify_python_environment.py --profile cpu
```

Linux grafiksel masaüstü oturumundan Electron'u derleyin ve başlatın. Başlatıcı
`.venv/bin/python3` dosyasını otomatik keşfeder ve arka ucu başlatır:

```bash
cd electron
npm ci
npm run build
npm run electron:dev
```

Masaüstü `npm ci` komutu Pi'yi de kurar. Varsayılan Pi bağlantısı temel yapılandırmadaki
DeepSeek kimlik bilgisini yeniden kullanır ve arka uç başladığında kontrol edilir; özel
model kimlik doğrulaması [Pi yapılandırması](docs/pi-rpc-provider.md) belgesinde açıklanmıştır.

Bunun yerine headless bir arka uç için proje kök dizininden şunu çalıştırın:

```bash
uv run --locked --no-sync python -m server.app --port 17777
```

Uzak ses, kayıt ve oynatma için aynı `.venv` içine T2 kurun. Ubuntu 24.04'te önce CI
tarafından kullanılan yerel önkoşulları kurun; diğer Linux dağıtımları kendi karşılık
gelen paket adlarını gerektirir:

```bash
sudo apt-get update
sudo apt-get install --no-install-recommends -y build-essential pkg-config portaudio19-dev
uv sync --locked --extra voice
uv run --locked --no-sync python tools/verify_python_environment.py --profile voice
```

Ses, yerel modeller ve masaüstü entegrasyonu için bileşene özgü notlara bakın:

- **Ses / AEC:** Linux resmi `aec-audio-processing==1.0.1` sdist tabanlı depoya dahil
  edilmiş kaynağı kullanır ve uyumsuz modern bir sistem Abseil sürümünün seçilmesini
  önlemek için paketlenmiş Abseil 20240722.0 sürümünü zorlar. Sistem kurulumu değişmez;
  Windows/macOS kendi kayıt defteri yapıtlarını korur. Kaynak kimliği, izole yama ve
  kaldırma koşulları [AEC köken](vendor/aec-audio-processing.PROVENANCE.md) belgesindedir.
  Derleme/içe aktarma başarısı gerçek cihazda yankı iptalini veya tam sesli etkileşimi onaylamaz.
- **VAD / NVIDIA:** Linux T3 vad ve `local-cu128` adayı açık Torch derleme seçimlerine
  ve kurulum/sözleşme CI'sına sahiptir. cu124 referansı Windows'a özgü kalır; gerçek GPU
  çıkarımı ve tam sesli etkileşim cihaz kabulü gerektirir. Aşağıdaki aday profillere bakın.
- **Masaüstü / duvar kağıdı:** GUI ve Wayland birleştirici entegrasyonu ayrı kabul gerektirir.
  Topluluk GNOME sonuçları niri, KDE veya diğer masaüstleri için destek oluşturmaz.

### VAD ve yerel modeller

T1/T2 ile aynı `.venv` ortamını kullanın ve tam yetenek/derleme kombinasyonunu seçin.

**T3 vad — gerçek zamanlı kesme:** Torch bir CPU derlemesi olarak gelir.

```powershell
uv sync --locked --extra vad --extra torch-cpu
uv run --locked --no-sync python tools\verify_python_environment.py --profile vad-cpu
```

**T4 embedded — yerel ses modelleri:** aynı ortamda CUDA profilini seçin. Windows'ta
`[tool.uv.sources]` bu extra'nın Torch/Torchaudio paketlerini PyTorch cu124 dizinine
yönlendirir.

```powershell
uv sync --locked --extra local-cu124
uv run --locked --no-sync python tools\verify_python_environment.py --profile cu124 --require-cuda-device
```

T4 `cu124` derlemesi `torch==2.6.0+cu124`, `torchaudio==2.6.0+cu124` ve yerel model
bağımlılıklarını sabitler. Bu, güncel onaylı yerel model profilidir.

**Deneysel local-rocm (Windows):** bu profil AMD'nin resmi ROCm 7.2.1 Windows PyTorch
destek matrisindeki GPU'ları hedefler. Aynı `.venv` ROCm 7.2.1, Torch/Torchaudio 2.9.1
ve yerel model bağımlılıklarını seçebilir. Kalıcı Qwen ASR ve GPT-SoVITS yan araçları
(sidecar) varsayılan olarak o ortamın yorumlayıcısını kullanır. Bu profil cu124/CPU Torch
derlemeleriyle çakışır. Kurulumdan sonra modelleri yüklemeden önce ortam kontrolünü ve
GPU hesaplama doğrulamasını çalıştırın. Desteklenen donanım, kurulum komutları ve
doğrulama adımları için [Windows ROCm sidecar kılavuzu](tools/rocm_sidecar/README.md)
belgesine bakın.

**Torch 2.7 profilleri:** `local-cu128` (Windows/Linux x86_64) ve `local-mps` (Apple Silicon)
kilitli Torch/Torchaudio 2.7.0 paketlerini seçer. Her ikisi de deneyseldir: GPT-SoVITS MPS,
kilitli 2.7.0 derlemesinde tekrarlanmamış olan Torch 2.6.0 üzerinde gerçek donanım kanıtına
sahiptir ve cu128 hala NVIDIA cihaz/model yeterliliğinden yoksundur. Windows cu124 referans
olmaya devam eder ve Windows ROCm AMD'nin 2.9.1 çiftini korur.

```bash
# Model bağımlılık kümesi dahil Windows/Linux NVIDIA adayı
uv sync --locked --extra local-cu128
uv run --locked --no-sync python tools/verify_python_environment.py --profile cu128

# Apple Silicon MPS
uv sync --locked --extra local-mps
uv run --locked --no-sync python tools/verify_python_environment.py --profile mps
```

Yalnızca platformunuz için olan komutu seçin. Kurulum ve CPU sözleşme CI'sı GPU çıkarımını,
mikrofonları, kesintisiz oynatmayı veya kesmeyi onaylamaz. Sorun #67, M4 Max üzerinde
bağımsız Qwen-ASR MPS sonuçlarını bildirir; uygulama şu anda yalnızca CPU/CUDA Qwen cihaz
seçimini kabul eder. `local-mps` kurmak uygulama ASR MPS yönlendirmesini etkinleştirmez.
GPT-SoVITS, `local-mps` ortamı üzerinden MPS yolunu destekler.

RTX 50 serisi kullanıcıları cu128'i değerlendirmelidir; cu124 bir Blackwell temel çizgisi
değildir. FlashAttention isteğe bağlı kalır. Uyumlu cp312/Torch 2.7/cu128 topluluk
Windows ve yukarı akış Linux wheel'ları bulunmuştur; kaynaklar, karmalar ve doğrulama
sınırları için [Torch 2.7 ve FlashAttention adayları](docs/torch27_candidates.md) belgesine bakın.

### Sohbet uzunluğu ve Work raporları

Yerleşik Japonca Kurisu personası normalde en fazla altı cümleyle yanıt verir; ayrıntı
istekleri veya yeterince doğru bir yanıt daha uzun olabilir. Settings'teki Japonca persona
geçersiz kılması yine de bu varsayılanın yerini alır ve varsayılan olarak boş kalır. Bu,
rapor bağlamı üzerinde bir sınır değil, bir konuşma tarzı kuralıdır. Mevcut sohbette kabul
edilen Work için en son terminal raporu, yeniden başlatma sonrası da dahil olmak üzere takip
soruları için eksiksiz olarak kullanılabilir kalır. İlerleme güncellemeleri ve sözlü
tamamlama raporları kısa kalır. Provider raporları kaynaklarını korur ve Host'un
tamamlama/doğrulama durumunun yerini almaz.

### Harici çalışma zamanı varlıklarını kurun

[İsteğe bağlı karakter RAG](docs/character_rag.md) varsayılan olarak kapalıdır ve uzak ve
yerel Main Chat ile çalışır. Derlenebilir bir Çince/Japonca başlangıç derlemi içerir ve
kişisel bilgi dizinlerini destekler. Settings uygulanan eşikleri ve yükleme durumunu gösterir.
RAG yerel gömme/Torch bağımlılıkları ekler; kılavuz kurulum, tanılama ve değerlendirme
sınırlarını kapsar.

Varsayılan yerel ses profili Qwen ASR ve GPT-SoVITS v3 ses paketlerini kullanır.
Görsel ve karakter paketleri isteğe bağlıdır:

```powershell
uv run --locked --no-sync python tools\external_assets.py verify C:\Downloads\amadeus-asr-qwen3-0.6b.zip
uv run --locked --no-sync python tools\external_assets.py install C:\Downloads\amadeus-asr-qwen3-0.6b.zip
uv run --locked --no-sync python tools\external_assets.py verify C:\Downloads\amadeus-voice-kurisu-gpt-sovits-v3.zip
uv run --locked --no-sync python tools\external_assets.py install C:\Downloads\amadeus-voice-kurisu-gpt-sovits-v3.zip

# İsteğe bağlı sahne ve karakter animasyonu (KTX2 + eşleşen video)
uv run --locked --no-sync python tools\external_assets.py install C:\Downloads\amadeus-visual-runtime.zip
uv run --locked --no-sync python tools\external_assets.py verify "C:\Downloads\amadeus-character-kurisu-2026.10.14-keypoint-return-v3.zip"
uv run --locked --no-sync python tools\external_assets.py install "C:\Downloads\amadeus-character-kurisu-2026.10.14-keypoint-return-v3.zip"
uv run --locked --no-sync python tools\external_assets.py status
```

[Resmi kaynak merkezi](https://code-amadeus.github.io/#resources), 40 video klibi (7.672 kare)
ve yeni bir anahtar nokta dönüş geçiş animasyonu dahil olmak üzere renk düzeltmeli
`2026.10.14-keypoint-return-v3` karakter paketini sağlar. Google Drive indirmesi için
28 parçanın tümünü ve yardımcı dosyaları tek bir dizinde toplayın, ardından tam ZIP'i
yeniden oluşturmak ve doğrulamak için `Assemble-Kurisu.ps1` betiğini çalıştırın.
Kurucuya tekil bir `.zip.001` parçası vermeyin.

Eski bir karakter paketini yükseltmek için arka ucu durdurun ve işleme pencerelerini kapatın,
özelleştirilmiş varlıkları yedekleyin, ardından yukarıdaki karakter `install` komutuna
`--overwrite` ekleyin. Eski yalnızca statik paketler desteklenmeye devam eder ancak video
yolunu etkinleştirmez. Kurulumdan sonra [önerilen grafik kurulumu ve gerçek kaynak
kontrolü](#önerilen-017-grafik-kurulumu) adımlarını izleyin.

**Kurisu v2Pro**'yu denemek için v3 ses paketinden sonra ayrı olarak sağlanan deneysel
eklentiyi kurun. v2Pro GPT/SoVITS kontrol noktası çiftini ve ERes2Net konuşmacı kodlayıcısını
içerir ve v3 paketi tarafından halihazırda kurulmuş olan BERT, CNHuBERT ve referans sesi
yeniden kullanır:

```powershell
uv run --locked --no-sync python tools\external_assets.py verify C:\Downloads\amadeus-voice-kurisu-gpt-sovits-v2pro-experimental.zip
uv run --locked --no-sync python tools\external_assets.py install C:\Downloads\amadeus-voice-kurisu-gpt-sovits-v2pro-experimental.zip
```

**Settings → Voice → Voice backends → Embedded GPT-SoVITS model** altında,
**Voice checkpoint profile** seçeneğini **Kurisu v2Pro · experimental** olarak seçin,
ardından arka ucu yeniden başlatın. `.env` yapılandırması için `TTS_VOICE_PROFILE=kurisu_v2pro`
ayarlayın; `.env.example` içinde varsayılan `kurisu_v3` olarak kalır. Adlandırılmış profiller
her iki kontrol noktasını birlikte seçer. Gömülü çalışma zamanı v1, v2, v2Pro, v2ProPlus ve
v3 kontrol noktalarını destekler; başka bir uyumlu çift için `TTS_GPT_MODEL_PATH` ve
`TTS_SOVITS_MODEL_PATH` ile `custom` kullanın. v2Pro/v2ProPlus ayrıca eklentide sağlanan
konuşmacı kodlayıcı ağırlığını gerektirir. Hızlandırma, ses ön ayarından bağımsız olarak
gerçek konuşma cihazını ve kullanılabilir uzantıları takip eder.

**v2ProPlus da aynı çıkarım ardışık düzeni tarafından desteklenir**; buna konuşmacı
koşullandırma, oturum önbelleğe alma, CUDA Graph ve akış oynatma dahildir. Kullanmak için
**Custom checkpoint pair** (`TTS_VOICE_PROFILE=custom`) seçin ve GPT ile SoVITS yollarını
uyumlu bir v2ProPlus çiftine ayarlayın, ardından arka ucu yeniden başlatın. v2Pro ile aynı
ERes2Net konuşmacı kodlayıcısını kullanır. Şu anda adlandırılmış bir Kurisu v2ProPlus profili
veya ayrı bir Plus varlık paketi yoktur; yukarıdaki deneysel Kurisu paketi v2Pro ağırlıklarını
içerir. Bu değişiklik için yapılan gerçek çıkarım doğrulaması v2Pro kullandı; v2ProPlus
gerçek ağırlıklarla ayrı olarak test edilmedi.

Hazır bir Qwen paketi yoksa yukarı akış anlık görüntüsünü aynı standart konuma indirin.
Çalışma zamanı çevrimdışı kalır ve mikrofon açıldığında örtük bir indirme başlatmaz:

```powershell
uv run --locked --no-sync python -c "from huggingface_hub import snapshot_download; snapshot_download('Qwen/Qwen3-ASR-0.6B', local_dir='assets/models/asr/qwen3-asr-0.6b')"
```

Japonca GPT-SoVITS ön ucu ilk kullanımda bir OpenJTalk sözlüğü hazırlar. Normal
uygulama başlatmasının çevrimdışı kalması gerekiyorsa bir kez önceden ısıtın:

```powershell
uv run --locked --no-sync python -c "import pyopenjtalk; print(pyopenjtalk.g2p('準備完了'))"
```

### Önerilen NVIDIA ses hızlandırması

Bu yerel CUDA iyileştirmeleri T4 `cu124` derlemesini ve yukarıdaki Qwen/GPT-SoVITS
varlıklarını gerektirir; T1 metin, uzak ses ve CPU profilleri bunları almaz. Bağımlılıkları
eşitlerken tam optional-extra seçiminizi koruyun; bkz. [kurulum profilleri](docs/install_profiles.md).

**Settings → Voice → Conversation recognition** altında **Qwen device** seçeneğini
`auto` üzerinde ve **Qwen CUDA Graph** seçeneğini etkin tutun. Varsayılanlar
`QWEN3_ASR_DEVICE=auto`, `QWEN3_ASR_CUDA_GRAPH=true` ve `QWEN3_ASR_FLASH_ATTN=true`
şeklindedir. Qwen hızlandırması TTS modundan bağımsızdır. CUDA Graph desteklenen bir NVIDIA
çalışma zamanı gerektirir; FlashAttention ek olarak uyumlu bir isteğe bağlı uzantı gerektirir.
Desteklenmeyen ortamlar uyumlu kod çözme/dikkat yolunu korur. Değişikliklerden sonra arka ucu
yeniden başlatın ve gerçek cihaz ve çıkarım yolu için tanılamayı kontrol edin.

**Settings → Voice → Advanced voice settings → Local TTS inference mode** ayarını
**Automatic (recommended)** üzerinde bırakın. `.env` yapılandırması için:

```dotenv
ENABLE_CUDA_GRAPH=auto
TTS_T2S_FLASH_ATTN=auto
```

Bunlar ayarlanmadığında da varsayılan değerlerdir. CUDA Graph, bir GPU sidecar dahil olmak
üzere gerçekten NVIDIA CUDA üzerinde çalışan GPT-SoVITS için otomatik olarak etkinleşir.
CPU, MPS, ROCm ve uzak TTS bunu otomatik olarak etkinleştirmez. Ana bilgisayarda başka bir
yerdeki NVIDIA GPU, bir CPU konuşma çalışma zamanı için hızlandırmayı etkinleştirmez.

İsteğe bağlı FlashAttention KV önbellek yolu, uyumlu bir `flash-attn` uzantısı mevcut
olduğunda FP16/BF16 ağırlıklarıyla NVIDIA Ampere veya daha yenisinde seçilir. Bu olmadan
mevcut PyTorch SDPA yolu etkin kalır. Uygulama uzantıları otomatik olarak kurmaz; bkz.
[isteğe bağlı uzantı kurulumu ve doğrulaması](docs/torch27_candidates.md#flashattention-wheel-inventory).

T2S CUDA Graph'ları kova şekillerini korurken varsayılan olarak tek bir maksimum kapasiteli
KV çalışma alanını paylaşır (`TTS_KV_CACHE_LAYOUT=nested`). Mevcut CUDA Graph ardışık düzeni
zaten tam TTS sentez isteklerini serileştirdiğinden, KV paylaşımı bu modda eşzamanlılığı azaltmaz.
Kod çözücü de tüm AR isteği boyunca çalışma alanını tutar; sıradan ASR çıkarımı ve ses
oynatma yine de çakışabilir. Her kovanın herhangi bir geçerli ön ek uzunluğu için yeniden
kullanılan bir Graph'ı vardır. İç içe (nested) istekler dolduğunda KV kopyalamadan zaten
yakalanmış daha büyük bir kovaya yükselir; eksik hedefler veya dolu bir maksimum kova tam
bağlamlı dinamik geri dönüşü korur. `bucket` kova başına bağımsız KV tutar ve yükselmez.
Modeli yüklemeden önce düzeni ayarlayın. Ölçülen bellek ve gecikme sonuçları için
[iç içe KV değerlendirmesi](docs/tts_nested_kv_evaluation_2026-10-14.md) belgesine bakın.

Grafik ve FlashAttention ayarları `0` (kapalı), `1` (açık istek) ve `auto` değerlerini kabul
eder. Mevcut `.env` veya masaüstü ayarlarındaki açık değerler önceliğini korur; katılmak için
**Automatic** seçin veya eski bir `0` değerini değiştirin. Manuel istekler yine de uyumlu
çalışma zamanı yetenekleri gerektirir. Konuşma boştayken masaüstü modunu değiştirin; `.env`
veya FlashAttention ayarını değiştirdikten sonra arka ucu yeniden başlatın. Başlangıç tanılaması
seçilen yolu bildirir. Sözce gruplaması değişmeden kalır ve isteğe bağlıdır.

### Yapılandırma ve başlatma

`.env.example` dosyasını `.env` olarak kopyalayın (Windows'ta `Copy-Item .env.example .env`;
macOS'ta `cp .env.example .env`). `.env` içinde `# DEEPSEEK_API_KEY=<your-api-key>`
satırının başındaki `# ` işaretini kaldırın ve `<your-api-key>` yerine anahtarınızı yazın.
Kullanılmayan provider'ların anahtarlarını yorum satırında bırakın, ardından Settings'i gözden geçirin:

- **Models:** `deepseek`, resmi uç nokta, `deepseek-v4-flash` ve bir API anahtarı;
- **Voice:** Fish Audio S2.1 + Kurisu önerilen uzak TTS profilidir; MiMo ve OpenAI uyumlu uç noktalar da desteklenir. T4 yerel yığını ayrıca bir Qwen model dizini, uyumlu bir GPT-SoVITS kontrol noktası çifti (varsayılan olarak **Kurisu v3** veya deneysel **Kurisu v2Pro**), referans ses/metin, mikrofon, AEC ve barge-in gerektirir;
- **General:** isteğe bağlı karakter paketi durumu ve sunum ayarları.

Amadeus'u başlatın:

- Windows: T1–T4 için paylaşılan başlatıcı olan `run_electron_utf8.bat`; `.venv` ortamını otomatik keşfeder.
- macOS: `cd electron && npm run electron:dev`.

Geliştirme başlatıcısı ve `npm run dev` varsayılan olarak `5173` portunu kullanır. Terminal
`EACCES` (bağlama reddedildi, muhtemelen sistem tarafından ayrılmış bir port) veya
`EADDRINUSE` (port meşgul) bildirirse **depo kök dizinindeki `.env`** içinde uygun bir port
seçin, örneğin:

```dotenv
AMADEUS_DEV_PORT=15173
```

1 ile 65535 arasında değişmez bir tam sayı kullanın. Mevcut bir işlem ortam değişkeni
`.env` dosyasını geçersiz kılar; `electron/.env` bu portu yapılandırmaz. Değiştirdikten sonra
tüm başlatıcıyı yeniden başlatın. Vite, Electron pencereleri ve arka uç kaynak kontrolleri
seçilen portu paylaşır; Electron yalnızca Vite dinlemeye başladıktan sonra başlar. Bağlama
hatası sonsuza dek beklemek veya sessizce port değiştirmek yerine eyleme dönüştürülebilir
bir terminal mesajıyla çıkar. Windows'ta dışlamaları
`netsh interface ipv4 show excludedportrange protocol=tcp` ile inceleyin (`ipv6`'yı da kontrol edin).
Bu ayar arka ucun `17777` portunu değiştirmez.

Kaynağı güncelledikten sonra derlenmiş Electron ana işlemini yenilemek için başlatmadan önce
`electron/` dizininden `npm run build` çalıştırın. Daha sonra yalnızca portu değiştirmek
başka bir derleme değil, başlatıcının yeniden başlatılmasını gerektirir. Başlatıcının kapatılması
arka uç ve duvar kağıdı temizliğinin tamamlanabilmesi için Electron'dan çıkmasını ister.
Geçersiz bir geliştirme portu geliştirme başlatıcısını durdurur; bağımsız bir arka uç bir uyarı
günlüğe kaydeder ve yerel/dosya istemcilerini korurken geliştirme tarayıcısı kaynaklarını reddeder.

macOS oturum açılışında duvar kağıdını başlatmak için yerel `Amadeus Wallpaper.app` uygulamasını
kullanın. Derleme, doğrulama ve LaunchAgent kurulum adımları
[macOS duvar kağıdı başlangıcı](docs/macos_wallpaper_startup.md) belgesinde belgelenmiştir.

Başlangıç ayarlarını değiştirdikten sonra **Restart backend to apply** düğmesini kullanın.
**Not installed** durumundaki bir karakter paketi sağlıklıdır ve Chat, Work veya headless
başlangıcı devre dışı bırakmaz.

Varsayılan B2 AppSession eylem yolu ilk kurulumu engellemez. Chat ve Settings desteklenen
AUIP eylem modeli kimlik bilgileri olmadan da başlar; uygulama eylemleri engellenmiş kalır
ve Settings eksik yeteneği gösterir.

### VN Player kurulumu (Windows, deneysel)

VN Player ayrı olarak kurulmuş bir metin çıkarıcı ve uyumlu bir oyun gerektirir.
**0xDC00 Agent** veya **LunaTranslator** seçeneklerinden birini seçin ve aşağıdaki kurulumunu izleyin.

#### 0xDC00 Agent

Bu yol için **kanca (hook) betiği oyunun çıkarma `.js` dosyasıdır**; **Full script for alignment**
ayrı, isteğe bağlı bir hikaye metni dosyasıdır ve boş bırakılabilir. Amadeus sizin için
Agent'ı, oyun betiklerini veya oyunları kurmaz.

1. [0xDC00 Agent sürümlerinden](https://github.com/0xDC00/agent/releases) Windows derlemesini
   indirin ve tüm arşivi çıkarın. `agent.exe` ve `data` klasörünü birlikte tutun.
2. Agent'ın betik seçicisinde [resmi betik koleksiyonunu](https://github.com/0xDC00/scripts)
   almak için **update scripts** kullanın. Oyununuzun platformuna ve sürümüne uyan betiği
   seçin; paylaşılan kütüphanelerini `data/scripts` içinde tutun. [Kurulum kılavuzu](docs/vn-text-sources.md#0xdc00-agent)
   ayrıca manuel kurulumu ve betiğin önce nasıl kontrol edileceğini açıklar.
3. Masaüstü profilinin beklenen uç noktası olan `127.0.0.1:9001` adresinde Agent'ın
   **WebSocket** çıktısını etkinleştirin. Amadeus üzerinden başlatmadan önce manuel olarak
   açılmış tüm Agent'ları kapatın. Pano çıktısı kullanılmaz.
4. **VN Player → Add game**'i açın. Bir oyun türü seçin, **0xDC00 Agent**'ı seçin, ardından
   oyunun gerçek `.exe` dosyasına, kanca `.js` dosyasına ve `agent.exe` dosyasına göz atın.
   Oyunun Steam başlangıcına ihtiyacı varsa **Steam**'i, başka bir başlatıcı için **I will start the game**
   seçeneğini seçin. Canlı metinle başlamak için tam hikaye betiğini boş bırakın.
5. **Save and test text**'e tıklayın, birkaç diyalog satırı ilerletin ve önizlemeyi oyunla
   karşılaştırın. Bu test model çağrısı gerektirmez. Doğru göründüğünde **Text looks right — start companion**
   seçeneğini kullanın. Model yanıtları için Settings'te **VN companion** tarafından kullanılan
   bağlantıyı yapılandırın; sonraki oturumlar **Start** kullanır.

#### LunaTranslator

Bu yol için tam LunaTranslator uygulamasını kullanın. **Agent ve `.js` betikleri gerekli
değildir**; bağımsız LunaHook tek başına bu entegrasyonun orijinal metin ağ hizmetini sağlamaz.

1. [LunaTranslator'ın resmi indirme kılavuzunu](https://docs.lunatranslator.org/en/README.html)
   izleyin, tam paketi çıkarın ve `LunaTranslator.exe` dosyasını çalıştırın.
2. Oyunu başlatın. Luna'nın **HOOK modunda** işlemini seçin, diyaloğu ilerletin ve metin seçim
   penceresinde oyuna uyan metin akışını seçin. Orijinal metnin gelmeye devam ettiğini doğrulayın;
   bkz. [resmi HOOK eğitimi](https://docs.lunatranslator.org/en/basicuse.html).
3. [Luna'nın ağ hizmetini](https://docs.lunatranslator.org/en/apiservice.html) etkinleştirin
   ve yapılandırılan portunu not edin. Oynarken Luna'yı ve hizmeti çalışır durumda tutun.
4. **VN Player → Add game** içinde **Luna original text (experimental)** seçeneğini seçin.
   **Luna WebSocket URL** değerini `ws://127.0.0.1:<port>/api/ws/text/origin` olarak ayarlayın;
   `<port>` yerine hizmetin gerçek portunu yazın. `/api/ws/text/trans` veya bir web sayfası adresi
   değil, orijinal metin uç noktasını kullanın.
5. Başlatmayı harici olarak yönetmek için **I will start the game** seçin; oyun yürütülebilir
   dosyası bu durumda boş bırakılabilir. Otomatik exe/Steam başlangıcı veya oyun penceresi
   görüşü için gerçek oyun `.exe` dosyasını sağlayın. **Full script for alignment** isteğe bağlı kalır.
6. **Text looks right — start companion** seçmeden önce **Save and test text** kullanın, diyaloğu
   ilerletin ve önizlemeyi karşılaştırın. Yakalama testi model çağrısı yapmaz; yanıtlar Settings'te
   **VN companion** tarafından kullanılan bağlantıyı gerektirir.

Amadeus Luna'yı başlatmaz veya kancalarını seçmez. **End session** Luna'yı kapatmadan akış
bağlantısını keser. Bkz. [Luna entegrasyon ayrıntıları](docs/vn-text-sources.md#lunatranslator).

Her iki kaynakta eksik metin, betik bağımlılıkları ve bağlantı hataları için
[sorun giderme](docs/vn-text-sources.md#setup-troubleshooting) belgesine bakın.

## Uyumluluk yolları

### İsteğe bağlı yerel LLM

Uzak Main Chat temel çizgisi yerine llama.cpp kullanmak için `LLM_PROVIDER=local` ayarlayın,
yürütülebilir dosyasını/GGUF'unu veya mevcut bir OpenAI uyumlu uç noktayı yapılandırın ve
gerektiğinde başlatın:

```powershell
.\start_llm_server.bat
```

Yönetilen llama-server varsayılan olarak 16k bağlam kullanır ve bir Chat isteğini kesmeden
yetersiz kapasiteyi reddeder. Kalıcı llama-cli oturumları llama-server'a geçmelidir. LM Studio
ve Ollama kapasite davranışı canlı kabul beklemektedir. Hybrid yapılandırılmış yerel HTTP ilk
cümlesi artı uzak yanıtı kullanır; saf yerel arka uç seçicisini kullanmaz. Hiçbir profil bir
DeepSeek arızasından sonra otomatik geri dönüş değildir. Ana akış Cooperative üzerinde
birleştirilmiştir; basic ve professional kullanılabilir kalır. Bkz.
[Chat çalışma zamanı ve ayarlar geçişi](docs/chat-runtime-convergence.md).

### İsteğe bağlı uzak model önerileri

Bunlar güncel API'ler için önerilen profillerdir. Yukarıdaki rol ayrımını değiştirmezler ve
Amadeus bir uç nokta arızasından sonra asla sessizce Provider değiştirmez:

| Sorumluluk | Önerilen profil | Güncel sınır |
|---|---|---|
| Main Chat API | DeepSeek Flash: `DEEPSEEK_BASE_URL=https://api.deepseek.com` ve `DEEPSEEK_MODEL_NAME=deepseek-flash` | `deepseek-flash` önerilen API model adıdır; bkz. [resmi model adı kılavuzu](https://api-docs.deepseek.com/quick_start/agent_integrations/). Mevcut açık model ayarları korunur. |
| Uzak konuşma sentezi | **Fish Audio S2.1**: `TTS_BACKEND=fish_audio`, `FISH_TTS_MODEL=s2.1-pro-free`; Kurisu sesi: `FISH_TTS_REFERENCE_ID=b450b19370434173b121446057622e9b` | Çift yönlü WebSocket akışı; yerel olarak işlenen cümle parçaları artımlı ses çıktısıyla `text → flush` kullanır. Mevcut Chat cümle zamanlaması korunur. |
| Çok modlu / Görüş | `gemini-3.7-flash` tercih edin; daha muhafazakar bir uyumluluk profili olarak `gemini-3.5-flash` kullanın | Host'a ait görsel bağlam yakalamayı işlem içinde gerçekleştirirken, görüntü teslimi hala Main Chat Provider'ını takip eder. Bağımsız Gemini Vision API yönlendirmesi uygulanmamıştır ve kullanımdan kaldırılan Gemini Live sidecar'ını geri getirmeyi ima etmez. |
| Work yürütme Provider'ı | Günlük görevler için Pi; karmaşık kodlama için Codex App Server | Masaüstü kurulumu sabitlenmiş Pi çalışma zamanını içerir; [model kimlik bilgilerini yapılandırın](docs/pi-rpc-provider.md). OpenClaw açık seçim için isteğe bağlı kalır; Browser yönetilen sayfa işlemlerini korur. |
| Work yürütme modeli | Codex App Server açıkça bir GPT-5.6 ailesi modeli veya `deepseek-flash` seçebilir | Yürütme modeli Work Provider'ına aittir ve Main Chat yönlendirmesini veya kimlik bilgilerini paylaşmaz. |
| AUIP çalışma zamanı eylem kararları | `AUIP_ACTION_PROVIDER=openai`, `AUIP_ACTION_MODEL=gpt-5.6-terra`, `AUIP_ACTION_REASONING_EFFORT=low` ve `AUIP_ACTION_SERVICE_TIER=fast` | Bu model AppSession eylemlerine ve katılımına karar verir; bir AUIP Artifact'i yazan yürütme Provider'ı değildir. `fast` API projesi için kullanılabilirlik gerektirir. |

### Önerilen uzak TTS: Fish Audio + Kurisu

T2 voice kurulumundan sonra **Settings → Voice → Speech synthesis** altında **Fish Audio**
seçin, API anahtarını girin ve arka ucu yeniden başlatın. Şunları kullanın:

| Ayar | Önerilen değer |
|---|---|
| Fish çıkarım model ID'si (S2.1 ücretsiz model) | `s2.1-pro-free` |
| Kurisu sesi / referans ID'si | `b450b19370434173b121446057622e9b` |
| Ses sayfası | [Makise kurisu / 牧濑红莉栖](https://fish.audio/zh-CN/app/text-to-speech/?modelId=b450b19370434173b121446057622e9b) |
| WebSocket uç noktası | `wss://api.fish.audio/v1/tts/live` |
| Gecikme modu | `balanced` |

Eşdeğer yerel `.env` yapılandırması şöyledir:

```dotenv
TTS_BACKEND=fish_audio
FISH_TTS_API_KEY=<your-fish-api-key>
FISH_TTS_MODEL=s2.1-pro-free
FISH_TTS_REFERENCE_ID=b450b19370434173b121446057622e9b
FISH_TTS_LATENCY=balanced
```

Japonca ses ID'si çıkarım model ID'sinden ayrıdır. GUI kimlik bilgileri mevcut şifreli
depoyu kullanır. Bu uzak öneri varsayılan gömülü GPT-SoVITS arka ucunu değiştirmez.
DeepSeek ile yapılan üç denemelik bir Windows temel ölçümünde `chat.send` komutundan ilk
sessiz olmayan cihaz yazımına kadar **3.70 sn** medyan ve ek olarak yaklaşık 91 ms bildirilen
çıkış gecikmesi ölçülmüştür; diğer ağlar ve soğuk başlangıçlar değişiklik gösterir.
Bkz. [Fish Audio kurulumu, parça sondaları ve ses kontrolleri](docs/fish_audio_websocket.md).

## Harici modeller ve çalışma zamanı varlıkları

Model ağırlıkları, referans sesler, karakter paketleri ve büyük veya telif hakkına duyarlı
medya ayrı olarak dağıtılır. Kaynak deposu gerekli simgeleri, varsayılan duvar kağıdını,
şemaları, doğrulayıcıları ve kurulum aracını tutar.

Kullanılabilir kaynak bağlantıları ve indirme bilgileri için [Code Amadeus kaynak merkezini](https://code-amadeus.github.io/#resources) ziyaret edin.

Yerel ses dizin sözleşmeleri `asr-qwen3-0.6b` ve `voice-kurisu-gpt-sovits-v3` ile
v2Pro için isteğe bağlı `voice-kurisu-gpt-sovits-v2pro-experimental` eklentisidir. v3 paketi
eklentinin gerektirdiği paylaşılan kaynakları sağlar. `visual-runtime` ve `character-kurisu`
sahne ve karakter sunumunu etkiler. Paket içerikleri ve kurulum ayrıntıları için
[varlık paketi kılavuzu](docs/external_asset_bundles.md) belgesine bakın.

```powershell
uv run --locked --no-sync python tools\external_assets.py verify C:\path\to\asset-bundle.zip
uv run --locked --no-sync python tools\external_assets.py install C:\path\to\asset-bundle.zip
uv run --locked --no-sync python tools\external_assets.py status
```

Bir paket herhangi bir katmandan kurulabilir: `external_assets.py` yalnızca Python standart
kütüphanesini kullanır. Yerel ses modellerini çalıştırmak ek olarak eşleşen model
bağımlılıklarını ve donanımı gerektirir; tek başına bir paket kurmak bunları eklemez.
Onaylı cu124 profili ve ROCm deneysel sınırı için [kurulum profilleri](docs/install_profiles.md) belgesine bakın.

Bir SpriteForge karakter paketi nihayetinde şuraya yerleşir:

```text
assets/spriteforge/runtime/kurisu/
  runtime_manifest.json
  graph_config.json
  spriteforge_mouth_config.json
  textures/
```

Kurucu standart `assets/...` düzenini korur, SHA-256 doğrular, özdeş dosyaları atlar ve
beklenmeyen üzerine yazmaları reddeder. Bkz. [harici varlık paketleri](docs/external_asset_bundles.md)
ve [karakter paketi sözleşmesi](docs/character_pack_authoring.md).

### Duvar kağıdı modu (Lively Wallpaper önerilir)

Windows'ta açık kaynaklı [Lively Wallpaper](https://github.com/rocksdanister/lively),
Amadeus'un web duvar kağıdı için önerilen barındırıcıdır. Windows varsayılan olarak kontrol
panelini açar (`AMADEUS_WINDOWS_STARTUP_MODE=window`). Doğrudan duvar kağıdına girmek için
kenar çubuğunda **Wallpaper** kullanın veya **Settings → General → Startup mode** ayarını
değiştirin. Etkinleştirildiğinde, yönetilen duvar kağıdı modu Lively 2.2.1.0'ı hazırlar,
sahneyi bağlar ve normal **Quit Amadeus** çıkışında önceki duvar kağıdını geri yükler.
`--no-wallpaper` normal bir pencere açar. Eksik Lively winget üzerinden kurulur; yardımcı,
arka uç yorumlayıcısı tarafından çalıştırılan depoya eklenmiş bir Python betiğidir, bu nedenle
derleme adımı veya .NET SDK gerekmez. Giriş yüzeyi ve anormal çıkış sınırlamaları
[#185](https://github.com/Code-Amadeus/Amadeus/issues/185) içinde izlenmeye devam etmektedir.
Bkz. [Windows yaşam döngüsü ve deneyler](docs/windows_wallpaper_lifecycle.md).

Wallpaper Engine uyumlu kalır. Orijinal manuel iş akışı için `AMADEUS_WALLPAPER_HOST=external`
ayarlayın: Amadeus'u başlatın, aşağıdaki URL'yi Lively'ye ekleyin (WebView2 önerilir),
ardından Amadeus kenar çubuğunda **Wallpaper**'a tıklayın:

```text
http://127.0.0.1:17777/wallpaper/lively/index.html
```

Bu kararlı giriş noktası gerçek varlık ve köprü portlarını otomatik olarak keşfeder ve
duvar kağıdı modu kapalıyken yerinde bekler. `17778` veya `17797` portlarını sabit
kodlamayın. Tanılama için
`uv run --locked --no-sync python tools\run_wallpaper_engine_bridge.py` komutunu çalıştırın
ve yazdırılan `Lively URL` adresini kullanın. Bkz. [Lively giriş kılavuzu](wallpaper/lively/README.md).

macOS'ta karşılık gelen bir Lively/Wallpaper Engine masaüstü barındırıcısı yoktur.
**Wallpaper** etkinleştirildiğinde Electron tam sahneyi masaüstü düzeyinde barındırır ve
etkileşimli Canvas için ayrı bir şeffaf pencere kullanır. Sahne Finder masaüstü simgelerini
engellememek için tıklama geçirgen (click-through) kalır. macOS Electron duvar kağıdı
barındırıcısı topluluk gerçek cihaz doğrulamasına sahiptir; bağımlılık ve CI çalışmaları
[#46](https://github.com/Code-Amadeus/Amadeus/pull/46) tarafından izlenmektedir ve
imzalama, noter onayı ile bir yükleyici henüz dahil edilmemiştir.

### Grafik performansı

Tüm PixiJS karakter ve duvar kağıdı yüzeyleri tek bir grafik profilini paylaşır. Bunu
**Settings → Graphics & performance** altında veya `.env` üzerinden yapılandırın:

[GUI önizlemesi](docs/images/graphics-performance-settings.png) (yeniden başlatma bekleyen özel ayarlar).

| `GRAPHICS_PROFILE` | Maksimum kare hızı | Çözünürlük | Amaç |
|---|---:|---:|---|
| `standard` (varsayılan) | 60 FPS | Yerel device-pixel ratio | Animasyon kalitesini koruma |
| `power_saving` | 30 FPS | En fazla 1.5× | GPU kullanımını, güç tüketimini ve ısıyı azaltma |
| `custom` | `RENDER_MAX_FPS` | `RENDER_MAX_RESOLUTION` | Özel performans bütçesi ayarlama |

Özel kare hızları 10–240 FPS ve çözünürlük 0.25–4.0 aralığını destekler. Örnek:

```dotenv
GRAPHICS_PROFILE=custom
RENDER_MAX_FPS=45
RENDER_MAX_RESOLUTION=1.25
```

Wallpaper Engine [`applyGeneralProperties().fps`](https://docs.wallpaperengine.io/en/web/performance/fps.html)
aracılığıyla bir kullanıcı FPS ayarı sağladığında, çalışma zamanı bu ayar ile proje profilinden
düşük olanını kullanır. Electron, Lively ve diğer karakter yüzeyleri doğrudan proje profilini
kullanır. **Custom** seçildiğinde GUI özel FPS ve piksel yoğunluğu sınırlarını gösterir ve
ön ayarlar değiştirilirken bu değerleri korur. Kaydedilen masaüstü ayarları arka uç yeniden
başlatıldığında uygulanır; ardından mevcut karakter ve duvar kağıdı pencerelerini yeniden açın.
Sayfa mevcut arka uç sınırlarını kaydedilen seçimlerden ayrı gösterir. Wallpaper Engine daha
düşük bir FPS sınırı uygulayabilir; görüntülenen sınırlar ölçülen kare hızları değildir.

#### Önerilen 0.17 grafik kurulumu

[Varlık talimatlarını](#harici-çalışma-zamanı-varlıklarını-kurun) kullanarak eşleşen video
karakter paketini kurun, ardından **Settings → Graphics & performance** altında şu ayarları
kontrol edin:

| Ayar | Önerilen değer | Eşdeğer yapılandırma |
|---|---|---|
| Graphics profile | Standard (60 FPS) | `GRAPHICS_PROFILE=standard` |
| Frame source | Automatic · video when available | `RENDER_FRAME_SOURCE=auto` |
| Frame cache budget | Automatic · video 384 MiB / static 2 GiB | `RENDER_FRAME_BUDGET_MIB=auto` |
| Sample animation textures | On | `RENDER_TEXTURE_SAMPLING=true` |
| Reuse converted textures on disk | On | `RENDER_BC7_CACHE=true` |

Bunlar temiz bir Standard profili kurulumuyla eşleşir. **Yükseltme açık seçimleri korur**:
eski bir statik kaynak, sabit önbellek bütçesi veya devre dışı bırakılmış örnekleme hala
önceliğe sahiptir. Bu seçimleri Settings'te güncelleyin. `.env` yapılandırması için tablodaki
değerleri kullanın ve [yapılandırma sahipliği](#yapılandırma-sahipliği) bölümünü kontrol edin:
masaüstü ayarları `.env` dosyasını geçersiz kılar ve üst işlem değerleri GUI'de kilitli görünür.

Arka ucu yeniden başlatın ve karakteri/duvar kağıdını yeniden açın. **Actual animation
frame source** altında etkin yüzey **Video with static heads · 384 MiB** bildirmelidir.
**Static frames** bildiriyorsa eşlik eden nedeni okuyun ve eşleşen paketi/kod çözücüyü kontrol
edin; tek başına Automatic seçmek videonun etkin olduğunu kanıtlamaz. Uyumlu video varlıkları
veya kod çözücü desteği olmadan Automatic, 2 GiB önbellek bütçesiyle statik kareleri korur.
Manuel olarak seçilen bir bütçe her iki yol için de geçerlidir.

Kare bütçesi, tüm uygulamayı, ses modellerini veya kod çözücü belleğini değil, korunan statik
kare CPU/GPU yüklerini sınırlar. Toplam VRAM sınırı veya her makinede garantili bir yüzde
azaltma değildir. [Ölçülen karşılaştırmalar ve temel çizgileri](docs/alpha-0.17.0-performance.md)
belgesine bakın.

#### Animasyon doku örneklemesi

Açıkça yapılandırılmadığında doku örneklemesi **yapılandırılmış 60 FPS'de açık**, diğer profil
kare hızlarında kapalıdır. Açık açma/kapama seçimleri korunur. Örnekleme, gerekli tutma
karelerini, animasyon süresini ve ağız çapa indekslerini korurken etkili FPS bütçesinin
üzerindeki kaynak kareleri atlar. Bunu 30 FPS güç tasarrufu profiliyle de açıkça
etkinleştirebilirsiniz. Disk doku önbelleği varsayılan olarak etkindir ve 4 GiB disk alanını
hedefler; bu bir disk bütçesidir.

Bu seçenekleri değiştirdikten sonra arka ucu yeniden başlatın ve karakteri/duvar kağıdını
yeniden açın. Yalnızca çizim FPS'sini değiştirmek doku önbelleğini hemen yeniden oluşturmaz.
Tam kare yükleme kullanmak için `RENDER_TEXTURE_SAMPLING=false` ayarlayın ve aynı şekilde
yeniden başlatın. Daha önceki [30 FPS örnekleme deneyi](docs/fps_texture_sampling_experiment_2026-09-16.md)
toplam RAM veya VRAM'i değil, CPU doku arabelleklerini ölçmüştür.

## Yapılandırma sahipliği

Başlangıç değerleri tek bir öncelik sırası kullanır:

1. Üst işlem ortam değişkenleri (en yüksek yetki; GUI'de kilitli olarak gösterilir)
2. Electron masaüstü ayarları
3. Depo kök dizini `.env`
4. `config/settings.py` içindeki varsayılanlar

Settings asla `.env` dosyasını yeniden yazmaz. Sıradan modeller, ses, mikrofonlar,
Provider'lar/MCP, görsellik, avatarlar ve karakter paketi durumu GUI'ye aittir; gelişmiş
tanılama, deneysel eşikler ve yalnızca test bayrakları `.env` içinde kalır. Gizli veriler
işletim sisteminin `safeStorage` şifrelemesini kullanır. Bkz.
[yapılandırma sahipliği](config/README.md) ve
[yerel örnek kimlik doğrulaması](docs/local_instance_authentication.md).

## Güncel sürüm sınırları

| Kapsam | Durum |
|---|---|
| T1/T2 (metin + uzak ses) | Windows, macOS ve Linux üzerinde kaynak dağıtımı; Windows referans platformdur, ayrı macOS T1/T2 ve Linux CI vardır |
| Linux | Kaynak dağıtımı gerçek donanımda doğrulandı; Ubuntu 24.04 CI, T1, T2 Voice kaynak derlemelerini ve Electron derlemesini kapsar. Ortama özgü notlar için [Linux kurulumu](#linux) bölümüne bakın |
| T3 vad | NVIDIA GPU gerekmez; açık bir CPU derleme seçimi kullanır |
| `cu124` derlemesi ile T4 (yerel CUDA 12.4 ses) | Windows + NVIDIA; onaylı yerel model yapılandırmasını takip eder |
| AMD ROCm 7.2.1 | AMD'nin resmi Windows destek matrisindeki GPU'ları hedefler; Qwen ASR / GPT-SoVITS yan araçlarıyla `local-rocm` deneysel profili. Bkz. [kurulum ve doğrulama](tools/rocm_sidecar/README.md) |
| NVIDIA cu128 | Deneysel Torch 2.7.0 kilidi ve kurulum CI'sı; tam cihaz/model yeterliliği bekleniyor |
| Apple Silicon MPS (T4 derleme `mps`) | Deneysel; kurulum CI'sı ile `local-mps` üzerinden kurulur; TTS gerçek donanım kanıtı kilitli Torch 2.7.0 öncesine dayanır; yerel ASR ve uyandırma kelimesi CPU'da kalır |
| 8 GiB VRAM / 16–32 GiB RAM | Hedef yapılandırma; gerçek kullanım model seçimine bağlıdır |
| Uzak DeepSeek Main Chat | İlk sürüm varsayılan profili |
| Uzak ASR / TTS | Açık uyumluluk yolu, asla sessiz bir geri dönüş değildir |
| Electron yükleyicisi | Henüz sağlanmadı; kaynaktan başlatın |
| macOS Electron duvar kağıdı barındırıcısı | Topluluk gerçek cihaz doğrulaması; bağımlılık/CI #46 tarafından izleniyor, henüz imzalama, noter onayı veya yükleyici yok |
| Docker | Desteklenen bir masaüstü kurulum yolu değildir |
| SpriteForge karakter paketi | Harici olarak dağıtılır; kaynak onsuz başlar |
| VTS | Varsayılan olarak devre dışı bırakılmış uyumluluk yolu |
| VN Player | Deneysel; [kurulum ve ilk metin yakalama](#vn-player-kurulumu-windows-deneysel) |
| Duvar kağıdı barındırıcıları | Windows'ta Lively / Wallpaper Engine; macOS Electron barındırıcısı yukarıda belirtildiği gibi topluluk gerçek cihaz doğrulamasına sahiptir |
| PyQt / eski duvar kağıdı barındırıcıları | Herkese açık ana hattan emekliye ayrıldı |
| Claude CLI Provider | Planlanan gelecekteki ana hat Provider'ı; henüz canlı çağırıcı yok |

## Geliştirme ve katkı

```powershell
uv sync --locked --extra dev      # Core + geliştirme araçları; seçilmeyen ses/model katmanlarını kaldırır
# Ses/modelleri korumak için tam kurulum komutunun sonuna --extra dev ekleyin
uv run --locked --no-sync python tools\verify_python_environment.py --profile ci
uv run --locked --no-sync python -X utf8 tools\run_tests.py

cd electron
npm ci
npm run build
npm audit --audit-level=high
```

Bir değişiklik göndermeden önce [CONTRIBUTING.md](CONTRIBUTING.md) ve [ROADMAP.md](ROADMAP.md)
belgelerini okuyun. Ürün anlambilimi, yetki, protokoller, Provider'lar/MCP/Skills,
Project'ler/Draft'lar/Artifact'ler veya AUIP değişiklikleri bir Issue ile başlamalıdır.
Küçük düzeltmeler, dokümantasyon, testler ve yalnızca sunum amaçlı UI değişiklikleri
doğrudan bir PR açabilir. Güvenlik sorunlarını [SECURITY.md](SECURITY.md) kapsamında gizli
olarak bildirin.

## Herkese açık geçmiş ve lisans

Herkese açık depo hazırlanmış tek bir kök commit ile başlar. Dahili geliştirme commit'leri,
deneysel dallar, silinmiş karakter medyası, modeller, kimlik bilgileri, oturumlar, kişisel
yollar ve orijinal ortak yazar meta verileri taşınmamıştır. Kaynağın kendisi gözden geçirilen
sürüm sınırına göre dahil edilmeye devam eder.

Amadeus birinci taraf kaynak kodu ve değişiklikleri
[GNU Affero General Public License v3.0 (AGPL-3.0)](LICENSE) altında açık kaynaklıdır.
Üçüncü taraf bileşenler [LICENSES](LICENSES/README.md) ve
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) altında kayıtlı kendi lisanslarını korur.
Kod lisansı karakter, model, referans ses veya harici varlık paketleri için otomatik haklar
tanımaz.

## İlgili projeler

- [Pi](https://github.com/earendil-works/pi): Amadeus'un varsayılan günlük görev ajanının arkasındaki MIT lisanslı ajan araç seti. Amadeus, sabitlenmiş kodlama ajanı çalışma zamanını yerel RPC üzerinden entegre eder; bkz. [Pi entegrasyonu ve yapılandırması](docs/pi-rpc-provider.md).
- [Aqua-TTS](https://github.com/Lucas1479/Aqua-TTS): MIT lisanslı düşük gecikmeli bir GPT-SoVITS v3 çıkarım çalışma zamanı. Amadeus'un bugün başlamak için Aqua'ya ihtiyacı yoktur.
- [Amadeus SpriteForge](https://github.com/Code-Amadeus/Amadeus-SpriteForge): yerel sprite incelemesi, davranış grafiği düzenleme ve KTX2 karakter paketi önizleme/dışa aktarma için herkese açık **0.1.0 Source Alpha**. AGPL-3.0-only altında lisanslanmıştır; üretim hizmetleri Amadeus çalışma zamanından ayrıdır.
- [Deneysel uzantı Host profili](docs/extension_host_profile_v0.1.md): uygulanan yerel wheel TTS/MCP/Skill/tema alt kümesi, paket uygulama yaşam döngüsü, Agent bağlama ve güncel sınırlar. Bu kararlı bir SDK veya tam uzantı protokolü uyumluluk iddiası değildir.
- [Uzantı yazımı](docs/extension_authoring.md): minimal statik kontroller, yerel wheel örnekleri ve uygulanan Host destek sınırı.
- [Deneysel eklenti kataloğu](docs/extension_catalog.md): gözden geçirilmiş tam yapıtları inceleyin, kurun ve manuel olarak güncelleyin; herkese açık yayınlama ve bağımsız inceleme beklenmektedir. Bkz. [sürüm kontrol listesi](docs/verification/extensions/store-v1.md).
- [AUIP](https://github.com/Code-Amadeus/AUIP): Amadeus'ta uygulanan deneysel uygulama oturumu / tipli eylem protokolü. Ayrı depo durumunu ve herkese açık uygulama giriş noktalarını belgeler; ayrı sürümlendirilmiş bir SDK ve uyumluluk paketi henüz yayınlanmamıştır.
- [GPT-SoVITS](https://github.com/RVC-Boss/GPT-SoVITS): gömülü konuşma sentezi çıkarım temeli.
- [OpenClaw](https://github.com/openclaw/openclaw): isteğe bağlı harici Work ağ geçidi.

<details>
<summary>Star History</summary>
<br />
<p align="center">
  <a href="https://github.com/Code-Amadeus/Amadeus/stargazers">
    <img src="https://raw.githubusercontent.com/Code-Amadeus/Amadeus/star-history/star-history.svg" alt="Amadeus Star History" width="620" />
  </a>
</p>
</details>

---

<div align="center"><em>El Psy Kongroo.</em></div>
