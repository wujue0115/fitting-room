<br>

<p align="center">
  <img src="./public/favicon.svg" width="96" alt="fitting room logo">
</p>

<h1 align="center">fitting room — 個人試衣間</h1>

<p align="center">建立自己的身形，試試不同裙型，從每個角度找到喜歡的比例。</p>

<p align="center">
  <a href="./LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="MIT license"></a>
</p>

<br>

以 Vue 3、TypeScript 和 Three.js 製作的瀏覽器試衣間，支援桌面與手機。輸入身體與衣服尺寸，即時查看 2D 正面比例或可旋轉的 3D 穿搭模型。人體採用 CC0 的 MakeHuman 基礎模型；衣物幾何由程式產生。無須上傳照片或登入。

## 使用方式

1. 按「身形設定」開啟設定視窗，調整身高、腿內長、肩寬、胸圍、腰圍、臀圍與腳長，單位皆為公分。
2. 按「衣著設定」選擇不對稱裙、A 字裙、直筒裙、百褶裙，或無袖洋裝。手機使用底部面板，只有設定內容可以捲動；關閉後回到穿搭預覽。
3. 套用參考尺寸，或自訂衣長、平量腰圍、顏色和內襯裙長。
4. 在 **3D** 模式拖曳旋轉，使用滾輪或雙指縮放；也可自動旋轉、切換正面／側面／背面、重設視角或切回 **2D**。
5. 按「匯出穿搭」下載 JSON 設定。目前不提供 JSON 匯入。

身體數值會自動保存在目前瀏覽器的 `localStorage`；衣物設定不會跨重新整理保留。無法使用 WebGL 時，可按提示切回 2D。

## 功能與尺寸

- 身高與肩寬等數值調整 3D 人體整體比例，腿長與圍度用於 2D 人形與 3D 衣物幾何。3D 人體尚未提供精確的局部形變。
- 四種裙型各有不同輪廓，百褶裙提供立體摺線。
- 2D 尺寸參考線、3D 旋轉縮放、自動旋轉與視角重設。
- 預設色票與自訂顏色、內襯裙開關、腰圍差提示。
- 響應式介面與 JSON 穿搭設定匯出。

參考商品圖片提供以下尺寸，並非各裙型的實測版型：

| 尺寸 | 最短衣長 | 最長衣長 | 腰圍（平量） |
| --- | --- | --- | --- |
| 1 | 65 cm | 87 cm | 32.5 cm |
| 2 | 75 cm | 97 cm | 32.5 cm |

平量腰圍 32.5 cm 約為一圈 65 cm。平裙襬款使用最長衣長作為裙長；不對稱裙使用最短與最長衣長。圖片內襯裙長 56 cm、平量腰圍 32 cm，具鬆緊腰帶，但伸展範圍未知；目前內襯模型寬度依身形近似，並未單獨模擬 32 cm 腰帶。

## 模型限制

這是 **比例與款式示意，並非真實布料物理模擬**。圍度以近似橢圓／圓截面轉成模型，裙襬展開量與摺線為示意設計，不代表實際裁片。腿內長從胯下至地面，裙長從腰線起算，洋裝從肩點起算。3D 人體的腿長與圍度仍是近似示意，沒有精確的局部形變；模型會限制不相容的腿長以防止軀幹反轉，因此極端比例可能與輸入值不同；極端尺寸仍可能造成模型穿插；布料厚度、彈性、垂墜、活動量與商品測量誤差未納入計算。請勿將預覽作為購買尺寸的唯一依據。

## Development

由 `pnpm create vue@latest fitting-room --typescript --bare` 建立。建議使用 `.node-version` 指定的 Node.js 24.16.0，以及 pnpm 11.5.1。

```sh
pnpm install --frozen-lockfile
pnpm dev          # 本機開發
pnpm dev:host     # 區網預覽：手機開啟 http://<電腦 IP>:5173
pnpm type-check   # TypeScript 型別檢查
pnpm test         # 網格反折、接縫與極端尺寸回歸測試
pnpm build        # 型別檢查與正式建置
pnpm preview      # 預覽 dist/
```

手機與電腦需在同一區網。Vite 不允許同一專案重複啟動開發程序，請先停止原有程序再重新執行。

主要程式：`src/App.vue` 管理設定及 SVG，`src/components/Fitting3D.vue` 管理場景與旋轉控制，`src/three/mannequin.ts` 建立連續人體與衣物曲面，`src/style.css` 定義響應式介面。

## Deploy

參考 `fish-eat-fish`，使用 Cloudflare Workers Static Assets 提供 `dist/`，設定見 [`wrangler.jsonc`](./wrangler.jsonc)。SPA 導覽找不到對應資產時會回傳 `index.html`，不需要額外 Worker 程式。參閱 [Cloudflare SPA 文件](https://developers.cloudflare.com/workers/static-assets/routing/single-page-application/)。

```sh
pnpm run deploy:check  # 建置並 dry-run，驗證設定，不會發布
pnpm exec wrangler login
pnpm run deploy       # pnpm deploy 是內建指令，這裡必須加 run
```

首次部署需要有權限的 Cloudflare 帳號。部署後網址為 `https://fitting-room.<your workers subdomain>.workers.dev`；這是網址格式範例，不代表已經發布。

若使用 Workers Builds 連接 Git 儲存庫：專案根目錄選此資料夾，build command 設為 `pnpm build`，deploy command 設為 `pnpm exec wrangler deploy`。CI 需以秘密變數設定 `CLOUDFLARE_API_TOKEN` 與 `CLOUDFLARE_ACCOUNT_ID`，不要提交憑證。

## License

[MIT](./LICENSE) © 2026–PRESENT Wujue.

## 3D 人體素材

[`female-base-mesh.glb`](./public/models/female-base-mesh.glb) 來自 [Innerscene 的 Female base mesh](https://www.innerscene.com/tools/library/3d-parts/female-base-mesh-3d-person-rigged-a-pose-dba97ed5)，源自 MakeHuman 素材，依 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) 提供。本站為其調整材質並搭配程式產生的服裝；原始模型並非真實人物的 3D 掃描。
