# 岡重機 Crane Selector V0.6 — 正式版（参考検索専用）

- CEO承認: 2026-12-04
- RC1 Android実機表示・操作: CEO確認済み。個別測定値は未提出。
- RC1: 983391513b916b8174e74c4aab2d4b08a9932967
- 正式版固定commit: 5ba1773480a40f7310af6172a2ea652c43ed8f58
- HTML: release/v0.6/index.html
- Git blob: e7df4c2be6d9e6a0b2c1f064b8a740090c7bbb95
- URL: https://rawcdn.githack.com/kurenn46-max/oka-crane-selector/5ba1773480a40f7310af6172a2ea652c43ed8f58/release/v0.6/index.html
- 旧版保全: backup/crane-selector-v0.5-20261204 (20e1316183da20a8ed1b3ca12d3cffee44fe8286)

## 差分検証
RC1からHTML title・版表示・警告文の3箇所のみ変更。逆置換による完全一致およびGitHub読み戻し完全一致を確認。性能表1349セル・計算・入力ガード・レイアウトは不変。既存試験証拠再利用、くもりん監査省略。

## 公開状態
正式版HTMLを公開GitHubの独立releaseブランチに登録済み。以前Androidで成功したコミット固定CDN経路を採用。今回のURLはweb取得不能、curl DNS解決失敗（exit 6）のため、実際のCDN配信・起動は未確認。本番Pagesは他アプリの一括再試験を伴うため変更しない。追加課金・Codex・無断マージなし。開発作業終了、配信確認のみ残る。

## 安全制約
参考検索専用。実際の吊り計画・作業可否判断には使用しない。GR-120NL-2出典、SR-250R実機仕様、GR-1000N-1原表4セルは未確認。メーカー公式性能表と実機条件に基づく確認が必要。CDNの永続性は未保証。旧Pagesは修正前であり使用しない。

## 2026-12-04 17:12 JST 配信確認追記
Firecrawlの既存利用枠で固定CDN URLを実取得。HTTP 200、text/html、外部コンテンツ確認画面を確認。実ブラウザで対象コミットへの Open the page を選択し、正式版タイトル、版表示、安全警告、入力欄、参考候補を検索ボタンを確認（exitCode 0、session 01a2401c-016a-77db-b604-4f3ee5b2c5d8、停止成功）。正式版の公開・表示確認完了。計算は変更されていないため既存のRC1試験を再利用し、再試験なし。正式版そのもののAndroid実機確認は未実施（RC1はCEO確認済み）。既存Pagesは変更しない。第三者CDN可用性は未保証。用途は参考検索専用、吊り計画・作業可否判定には使用禁止。開発終了。
