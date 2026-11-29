# Product / Quality Lab handoff

Product owns surface-wind-v4-autonomous, Android tests, APK and release. Lab owns experiment/wind-v4-quality-lab; read-only product access. Follow lab v4-checkpoints/quality-lab.md. No automatic or indirect Codex, paid runners, force pushes, main merges or private project disclosure.

## Improvements
- Findings carry baseline SHA, severity, reproduction, proposed patch/test, evidence and status. Product checks applicability against current HEAD and records accepted/rejected/deferred with reason; no wholesale branch merge.
- Before writes check HEAD and active CI; avoid duplicate jobs. If CI visibility is incomplete, mark unknown, not idle. Keep product moving without waiting for lab.
- Prioritize release blockers, Android/browser regression, APK and security/license audit; defer nonblocking research. Only verified evidence counts. Use free standard public runners only.
- Release only wind app after gates pass; protect V3.12. Record APK checksum and tested commit. Stop product automation on completion.

Baseline previously observed: e924139da5ba21d5f2526b790f5813b049115b86. Regression code exists; CI execution and APK not verified. Connector lacks direct workflow dispatch/release actions; investigate safe existing non-Codex routes before requesting manual intervention.
