# Independent audit
Baseline 0f04c433cf0615cbc0b42d34d54c0acd28325492. Static source inspection only; no CI or device execution. Cost: no additional paid resources.

HIGH: areaApply sets areaDirty=false before async refreshData/refreshSelectedForecast completes. renderWindMarkers uses areaDirty alone for stale styling. A subsequent render during loading or after failed refresh can show retained old samples as fresh. Reproduce: acquire data, pan, confirm, delay or fail forecast response, trigger map render. Proposed fix: track sample provenance independently of areaDirty; clear stale flag only on successful matching request, retain explicit old-data hint on failure. Test delayed and rejected responses.

MEDIUM: normal refreshData and refreshSelectedForecast map rows without isCenter, so center-first sort does not prioritize ordinary forecast center. Set isCenter from sample index zero after verifying samplePoints ordering; test center under collision.

Execution route: connector inventory has rerun existing jobs and read artifacts, no dispatch or release creation. Existing push/PR workflow or authorized manual dispatch may work, but not verified here. Public standard runner and release asset URL are candidate routes, not evidence of successful execution. No product writes, CI launches, or Codex calls. Product owner should verify against current HEAD and decide applicability.
