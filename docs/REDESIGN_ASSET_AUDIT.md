# Prepared asset audit

Measured in the local workspace before wiring the new assets into the UI. Pillow 12.2.0 fully decoded each JPEG and WebP pair and confirmed matching dimensions and WebP format. These checks verify file integrity and geometry; visual quality is reviewed separately in browser screenshots.

| Asset | Dimensions | JPEG bytes | WebP bytes |
| --- | ---: | ---: | ---: |
| biryani | 600×900 | 76,307 | 37,936 |
| butter_chicken | 900×600 | 84,649 | 46,984 |
| chinese | 900×675 | 126,923 | 77,552 |
| chole_bhature | 900×675 | 82,229 | 38,474 |
| chowmein | 640×478 | 58,208 | 32,280 |
| dal_makhani | 640×427 | 40,292 | 21,248 |
| dessert | 482×900 | 79,970 | 47,688 |
| dosa | 675×900 | 57,558 | 20,994 |
| idli | 800×600 | 115,222 | 75,598 |
| medu_vada | 900×675 | 98,340 | 52,942 |
| north | 900×898 | 147,670 | 85,192 |
| paneer | 900×506 | 83,842 | 47,932 |
| paratha | 900×675 | 95,014 | 48,884 |
| pav_bhaji | 675×900 | 142,208 | 95,874 |
| rasmalai | 900×600 | 39,936 | 18,004 |
| samosa | 900×676 | 104,131 | 55,628 |
| thali | 900×600 | 90,600 | 50,222 |
| tikka_masala | 600×900 | 54,802 | 26,858 |
| **Total** | **18 pairs** | **1,577,901** | **880,290** |

WebP preparation saves **697,611 bytes (44.21%)** across the 18 source files. No JPEG was removed. The source JPEG provenance and redistribution terms are not recorded in this repository; do not make a licensing claim about the photos from this audit.

The four local font files each have the expected `wOF2` signature: Bricolage Grotesque Latin 41,248 bytes, Latin extended 18,716 bytes; DM Sans Latin 36,932 bytes, Latin extended 18,228 bytes. `OFL-Bricolage-Grotesque.txt` and `OFL-DM-Sans.txt` exist, are readable, and contain SIL Open Font License text. Signature inspection does not replace a full font parser or browser rendering check.
