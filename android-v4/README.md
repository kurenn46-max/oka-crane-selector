# OKA Surface Wind V4 Android

添付の Alpha03 ZIP を取り込み、資産 `app/src/main/assets/index.html` が既存記録の SHA-256 と一致することを確認した。

- ZIP SHA-256 `05846aa1692d2464cbd5d19a38caccfd055363dd81151307c12d89008995e27b`
- 取込時の HTML SHA-256 `26f78e0ca025194853dea453033df3782417adf1b0431bf90d91f1cb7c85b3b9`
- 半径選択、画面範囲、範囲決定と端末内の復元を維持。範囲変更前の応答の表示を防ぎ、Android 15 の画面領域を調整した。

## ビルドと検証

Android SDK 35、Build Tools 35.0.0、JDK 17、Gradle 8.9 を用意する。リポジトリのルートから実行する。

```sh
gradle -p android-v4 --no-daemon :app:assembleDebug :app:lintDebug :app:assembleRelease
adb install android-v4/app/build/outputs/apk/debug/app-debug.apk
gradle -p android-v4 --no-daemon :app:connectedDebugAndroidTest
```

対象ブランチの Actions は公開リポジトリの無料標準ランナーを使う。V3.7〜V3.12 のブラウザ回帰、APK から取り出した HTML のテスト、Android 15 エミュレーターのテスト、署名・パッケージ・対象 SDK を照合する。ブラウザの予報応答は固定データで、エミュレーターは外部通信を止めた状態で試験する。QA APK は `jp.oka.surfacewind.qa` で、正式パッケージとは別にインストールされる。正式パッケージ `jp.oka.surfacewind` の成果物は未署名で、所有者の端末で署名するまでインストールできない。

## 外部サービスと配布判定

| 対象 | 確認事項 |
|---|---|
| [Open-Meteo](https://open-meteo.com/en/terms) | 無料サービスは非商用に限定される。業務用 QA ではアプリからの風・海況への無料 API 通信を遮断し、日本語で取得停止を表示する。 |
| [MET Norway](https://api.met.no/doc/TermsOfService) | 代替候補として京都の公開座標の位置予報を取得した。風速・風向は確認したが、同じ応答に瞬間風速・波高・潮位や複数モデルの値はない。アプリ全体の合算リクエスト数、キャッシュ、帰属および日本沿岸のデータを個別に検証する必要がある。 |
| [OpenStreetMap 地図タイル](https://operations.osmfoundation.org/policies/tiles/) | タイルは可視範囲に限定し、出典・識別用 UA・リファラー方針を設定。HTTP キャッシュを利用する。 |
| [Nominatim](https://operations.osmfoundation.org/policies/nominatim/) | Android からの予備検索経路を外した。地名検索は地理院、座標入力は端末内で処理する。 |
| [国土地理院](https://www.gsi.go.jp/kikakuchousei/kikakuchousei40182.html) | 出典とデータ加工の説明を表示する。公開地点で地名検索と標高タイルの HTTP 応答・CORS を確認した。 |
| [気象庁](https://www.jma.go.jp/jma/kishou/info/coment.html) | 舞鶴と敦賀の潮位表を公式 HTTPS URL から取得する。2件の公式データで HTTP 200 と CORS を確認し、固定データで画面表示を検証する。 |
| AndroidX | 依存の Apache 2.0 ライセンスと通知を APK に同梱する。 |

Android が許可した場合に端末の概算位置を取得する。地図の表示範囲は地図提供元へ、入力した地名は地理院へ送信される。地点と実測学習データは端末内に保存される。API キーと正式署名鍵はリポジトリに保管しない。

正式配布には、業務利用を許す無料の予報経路で風・海況の機能を検証し、所有者管理の正式署名でインストールと更新の互換性を確認する。
