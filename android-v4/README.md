# OKA Surface Wind V4 Android

Alpha03 の同梱 HTML を引き継いだ Android 版。元のチェックポイントの HTML SHA-256 は `26f78e0ca025194853dea453033df3782417adf1b0431bf90d91f1cb7c85b3b9`。

## 予報の提供元

| 項目 | 取得方法 |
|---|---|
| 風速・風向・最大瞬間風速 | dynamical.org の公開点予報から ECMWF IFS 制御予報の 10m 風成分と突風を取得。表示時刻は UTC の有効時刻を端末時刻で表示する。 [API の利用条件と制限](https://dynamical.org/api/) · [データライセンス](https://dynamical.org/license/) |
| モデル比較 | IFS 制御予報、NOAA GFS、ECMWF AIFS の同じ有効時刻を比較。元格子は 0.25°。取得できない変数は欠測として扱う。 [NOAA GFS](https://dynamical.org/catalog/noaa-gfs-forecast/) |
| 波高・ピーク周期 | NOAA CoastWatch の ERDDAP を経由した PacIOOS WAVEWATCH III 0.5° の近傍の有効な海上格子。検索地点から80km以内の値を格子までの距離とともに表示。CoastWatch取得エラー時は、同じPacIOOSデータの公式THREDDS点予報で約5日先まで補う。 [データと利用条件](https://upwell.pfeg.noaa.gov/erddap/info/ww3_global/index.html) |
| 精密地表風と学習 | 地理院の標高タイルと既存の地形・学習処理を使用。地表約2mの推定値。古いモデル名で保存された比較学習は新モデルの重みと区別し、観測記録は端末に保持。 [国土地理院利用規約](https://www.gsi.go.jp/kikakuchousei/kikakuchousei40182.html) |
| 潮位 | 舞鶴・敦賀の約45km以内で気象庁の潮位表を使用。海水温の提供は保留。 [気象庁利用規約](https://www.jma.go.jp/jma/kishou/info/coment.html) |
| 地図 | 可視範囲のOpenStreetMapタイル。ライセンス表記、アプリを識別するUA、HTTPキャッシュを使用。 [タイル利用規約](https://operations.osmfoundation.org/policies/tiles/) |

風の取得は0.25°格子へ丸め、重複地点の要求をまとめる。APIのバッチ上限内で直列送信し、取得結果を30分間再利用する。混雑時は Retry-After を優先する。円と画面範囲は表示点の配置を変える。同一格子から複数の地点を表示する場合がある。地形補正の細かさは元の気象モデルの分解能を意味しない。Open-Meteo の無料 API は非商用限定のため Android 版の通信対象から外している。 [Open-Meteo 規約](https://open-meteo.com/en/terms)

## ビルドと検証

Android SDK 35、Build Tools 35.0.0、JDK 17、Gradle 8.9 を使用する。実行試験は Android 16（API 36）。

```sh
gradle -p android-v4 --no-daemon :app:assembleDebug :app:lintDebug
node scripts/check-surface-wind-live.mjs
gradle -p android-v4 --no-daemon :app:connectedDebugAndroidTest
```

CI は公開リポジトリの標準無料ランナーで動作する。V3.7〜V3.12 と Android 用 HTML は固定応答のブラウザ回帰で試験する。実データの試験は固定応答を使用せず、若狭湾沖の公開座標（36°N, 135.5°E）で3つの値を取得し、Androidの画面でも数字と単位を照合する。QA APK の ID は `jp.oka.surfacewind.forecastqa`。以前のQA版と別にインストールできる。正式版の ID は `jp.oka.surfacewind`。

## V3.12との精度比較

ブラウザ回帰は機能互換性の検査であり、風や波の予報誤差の評価とは区別する。旧版の同一地点・初期時刻・検証時刻の保存済み実予報と独立した観測を対応付け、風速・突風・波高をそれぞれ MAE とバイアスで比較する。今回のCIにはその旧版実予報が揃っていないため、V3.12に対する精度差の判定は未検証。正式配布の署名鍵は所有者が管理する。
