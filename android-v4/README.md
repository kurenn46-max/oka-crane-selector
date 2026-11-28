# OKA Surface Wind V4 Android QA

このブランチの Android 実装は、GitHub 上の V3.12 のソースと Alpha02・Alpha03 の差分記録から再構成したものです。元の Android ZIP と Alpha01 の範囲モード・半径 UI は回収できていません。V3.12 と同じモデル別範囲で、地図移動後の範囲決定、古い応答の無視、未決定状態の復元を実装しています。

Android SDK 35、Build Tools 35.0.0、JDK 17、Gradle 8.9、Node.js を用意します。リポジトリのルートで次を実行します。

```sh
gradle -p android-v4 --no-daemon :app:assembleDebug :app:lintDebug
adb install android-v4/app/build/outputs/apk/debug/app-debug.apk
gradle -p android-v4 --no-daemon :app:connectedDebugAndroidTest
```

`surface-wind-v4-autonomous` の Actions は無料の公開リポジトリ標準ランナーを使います。従来のブラウザ回帰シナリオ、Android 画面の追加シナリオ、Android 15 エミュレーターのテスト、デバッグ署名・パッケージ名・対象 SDK の照合を行います。テストに成功した実行だけが QA APK を保存します。ライブ API の稼働確認、実機の許可ダイアログと現在地、元 ZIP との照合は別に記録します。

## 通信先と配布条件

| 対象 | 利用と確認事項 |
|---|---|
| [Open-Meteo 規約](https://open-meteo.com/en/terms) | 風・海況の取得。データの出典を画面に表示し、精密地表風はこのアプリの推定。無料 API は非商用と利用量制限が条件。公開対象の利用形態と想定負荷を配布前に確認する。 |
| [OpenStreetMap タイル規約](https://operations.osmfoundation.org/policies/tiles/) | タイルは可視範囲に限定し、出典とコピーライトリンクを画面に表示。WebView の識別子とリファラー方針を設定し、通常の HTTP キャッシュを使用。配布前に実機のリクエストヘッダーとキャッシュ挙動を確認する。 |
| [Nominatim 規約](https://operations.osmfoundation.org/policies/nominatim/) | Android からこのサービスへの検索フォールバックを外し、入力を二つの検索事業者へ転送する経路を削減。地名検索は地理院の検索、座標入力は端末内処理。 |
| [国土地理院 利用規約](https://www.gsi.go.jp/kikakuchousei/kikakuchousei40182.html) | 標高タイルと地名検索。画面に出典と標高タイルへのリンクを掲載。検索サービスのアプリからの利用条件と CORS を配布前に確認する。 |
| [気象庁 利用規約](https://www.jma.go.jp/jma/kishou/info/coment.html) | GitHub Pages 版は CI で舞鶴・敦賀の潮位表を取得している。Android QA APK では潮位表を同梱しておらず、Open-Meteo の推定にフォールバックする。 |
| AndroidX | WebKit とテスト依存は Apache-2.0。公開 APK の依存関係・NOTICE を対象ビルドで照合する。 |

アプリは位置情報を Android の許可後に取得します。地図の表示範囲をタイル提供元に、地点座標を予報提供元に、検索語を地名検索先に送信します。地点・実測学習データは端末内に保存されます。API キーや署名鍵をソースに含めません。

QA APK のパッケージ名は `jp.oka.surfacewind.qa` です。正式配布には元ソース照合、外部サービス条件確認、正式署名、実機チェックを記録します。
