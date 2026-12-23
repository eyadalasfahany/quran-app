# riwayah-text

`build.py` copies the King Fahd Complex's text and font of Shu'bah, Warsh and Qalun, byte for byte, into `apps/api/resources/riwayah-text`, and writes the ayah map beside them (ADR 0100).

1. Resolve and download the packages: `https://api.cms.itqan.dev/packages/resolve/<slug>/?version=1.0.0&language=ar` for `unicode-uthmanic-font-{hafs,shubah,warsh,qaloun}-narration`.
2. Unzip them into `hafs/`, `shubah/`, `warsh/` and `qalun/` in one folder.
3. `python3 -I tools/riwayah-text/build.py <that folder>`

The map must reach every Hafs ayah (al-Fatiha's basmala is unnumbered in Warsh and Qalun); the script stops otherwise.
Licence: CC BY-NC-ND 4.0. Never edit, subset or convert the copied files.
