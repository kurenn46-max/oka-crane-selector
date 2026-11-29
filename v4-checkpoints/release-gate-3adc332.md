# Release gate — 3adc3328

CI 46225727526 completed success; verified QA artifact 15295574437 (ZIP SHA256 39054c3600861490fe9677705c83156fd74610c6409c366971552952443adcc3); unsigned release artifact 15295828354 (ZIP SHA256 aadc79f2918089b287a2b643a7f93e30d341bcd68671de0f296b8aabec0a546b). These are ZIP digests, not APK digests. QA package differs from production.

Static review: manifest INTERNET and coarse location only, backup and cleartext disabled; WebView debug/file/content access disabled, geolocation permission gated, free Open-Meteo endpoints blocked. Complete asset/dependency rights, external data terms, privacy disclosure, signing and signed release install remain open. Lab outbox WIND-001/002 previously individually adopted; no further outbox findings observed.

Routes: owner local apksigner + manual GitHub release (preferred, key stays with owner); CI signing with existing owner-managed secret (not verified configured; no permission expansion); existing connector release creation unavailable (GET only). Do not publish debug or unsigned APK as production. No main merge, Codex or paid runner. No formal release until remaining gates pass.
