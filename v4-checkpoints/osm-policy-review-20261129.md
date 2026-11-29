# OSM policy review 2026-11-29
Official source: https://operations.osmfoundation.org/policies/tiles/
CI 46230985435 observed 10/15 main steps passed, Android emulator active. No CI-triggering paths changed.
Requirements: HTTPS canonical tile URL, visible attribution, identifiable agent, server-directed cache, no bulk/prefetch or default cache bypass. Native WebView previously inspected sets app-specific agent and disallows cleartext. Static HTML matching lines below; runtime attribution visibility, request scope and cache behavior remain unverified. Automated UI tests must intercept OSM tiles locally rather than scan live service. No full compliance claim. Other providers and owner signing remain open.

```text
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'unsafe-inline'; img-src 'self' blob: https://tile.openstreetmap.org; connect-src 'self' https://api.dynamical.org https://upwell.pfeg.noaa.gov https://pae-paha.pacioos.hawaii.edu https://msearch.gsi.go.jp https://cyberjapandata.gsi.go.jp https://www.data.jma.go.jp; base-uri 'none'; form-action 'none'">
<div class="attrib">© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a></div>
      地図は OpenStreetMap contributors。</p>
async function terrainTile(source,tx,ty){
      img.src="https://tile.openstreetmap.org/"+zoom+"/"+wx+"/"+ty+".png";
```
