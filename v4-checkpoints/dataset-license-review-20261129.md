# Dataset release review 2026-11-29
Source IDs verified in forecast-data.js at 90c4694b7454ff1f0ab0a7ea2deb604ed4b537de.
- noaa-gfs-forecast: CC BY 4.0, NOAA GFS from dynamical.org. https://dynamical.org/catalog/noaa-gfs-forecast/
- ecmwf-aifs-single-forecast: CC BY 4.0 plus ECMWF Terms of Use; attribution ECMWF AIFS Single from dynamical.org. https://dynamical.org/catalog/ecmwf-aifs-single-forecast/
- ecmwf-ifs-ens-forecast-15-day-0-25-degree: exact product terms pending.
- PacIOOS ww3_global: free use and redistribution, no warranty, not for legal use. https://pae-paha.pacioos.hawaii.edu/erddap/info/ww3_global/index.html . THREDDS scientific-use notification and acknowledgement request: https://pae-paha.pacioos.hawaii.edu/thredds/catalog/ww3_global/catalog.html?dataset=ww3_global%2FWaveWatch_III_Global_Wave_Model_best.ncd . NOAA mirror metadata still pending.
Existing UI names all these sources and disclaims safety use. ECMWF supplementary terms, GSI/JMA/OSM runtime compliance remain open.
Owner release checklist: after audit passes, download unsigned artifact 15297927551 from CI 46230985435 (or latest validated replacement), extract APK, verify APK SHA256 against evidence artifact 15297942386 (not ZIP hash), sign with owner-controlled key using tested sign.sh, verify and install, then upload signed APK and SHA256 via https://github.com/kurenn46-max/oka-crane-selector/releases/new . Android-only signing tool availability not verified. No owner keys in chat or repo. No release before gates pass.
