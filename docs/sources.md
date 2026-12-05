# Sources

This file records formula references and the source of every implemented non-derived constant. No external book text or paid-software code is copied.

## Implemented calculations

| Subject | Source | Use and verification |
| --- | --- | --- |
| Angle conversions, DMS/gon/mils, bearings, latitude/departure, COGO | Ghilani, Charles D., *Elementary Surveying: An Introduction to Geomatics*, 15th ed., Pearson, 2017; Schofield, W. and Breach, M., *Engineering Surveying*, 6th ed., Butterworth-Heinemann, 2020 | Standard surveying definitions (`6400 NATO mils = 360°`, `400 gon = 360°`). |
| Traverse adjustments (Bowditch, Transit, Crandall) & omitted measurements | Ghilani, *Elementary Surveying*, 15th ed., 2017; Bannister, A., Raymond, S., and Baker, R., *Surveying*, 7th ed., Pearson, 1998 | Crandall's rule implemented as weighted least squares holding bearings fixed and adjusting distances with weight `1/d`. |
| Area by coordinates (shoelace), DMD, Trapezoidal, Simpson's 1/3, parcel subdivision | Ghilani, *Elementary Surveying*, 15th ed., 2017; Uren, J. and Price, W. F., *Surveying for Engineers*, 5th ed., Palgrave Macmillan, 2010 | Exact cross-product, DMD, offset quadrature, and half-plane clipping subdivision. |
| Rise-and-fall, Height of Instrument, reciprocal levelling, two-peg test, curvature & refraction, trig heights | Schofield and Breach, *Engineering Surveying*, 6th ed., 2020; Bannister et al., *Surveying*, 7th ed., 1998 | Default `R = 6,371,000 m` (mean Earth radius) and `k = 0.13` (standard refraction coefficient) are user-editable inputs. |
| Transverse Mercator (Krueger 4th-order `n`-series) | Karney, C. F. F., *Transverse Mercator with an accuracy of a few nanometers*, Journal of Geodesy 85(8), 2011; IOGP Publication 373-7-2 (Geomatics Guidance Note 7, part 2) | Verified by round-trip tests to better than 0.1 mm across Nigeria NTM belts and UTM zones 31N–33N. |
| 3D Geocentric ECEF, Molodensky, and 7-parameter Helmert | IOGP Publication 373-7-2 (Geomatics Guidance Note 7, part 2); Bowring, B. R., *Transformation from spatial to geographical coordinates*, Survey Review 23(181), 1976 | Position Vector (EPSG:9606) and Coordinate Frame (EPSG:9607) sign conventions explicitly separated and labelled. |
| Matrix decompositions (LU/Gauss-Jordan, Cholesky, QR) | Golub, Gene H. and Van Loan, Charles F., *Matrix Computations*, 4th ed., Johns Hopkins University Press, 2013 | Verified numerically in `tests/matrix.test.js`. |

## Verified geodetic, projection & unit constants

| Constant / Definition | Value / Parameters | Source, Retrieval Date, and Status |
| --- | --- | --- |
| International length & area units | `1 ft = 0.3048 m`, `1 ftUS = 1200/3937 m`, `1 chain = 66 ft`, `1 link = 0.01 ch`, `1 yd = 3 ft`, `1 ha = 10,000 m²`, `1 acre = 43,560 ft² = 4,046.8564224 m²` | NIST Special Publication 811, 2008, Appendix B. **VERIFIED.** |
| Ellipsoid: WGS 84 (`EPSG:7030`) | `a = 6,378,137.0 m`, `1/f = 298.257223563` | EPSG Registry / NGA, retrieved 2026-12-05. **VERIFIED.** |
| Ellipsoid: GRS 1980 (`EPSG:7019`) | `a = 6,378,137.0 m`, `1/f = 298.257222101` | EPSG Registry / IUGG 1979, retrieved 2026-12-05. **VERIFIED.** |
| Ellipsoid: Clarke 1880 (RGS) (`EPSG:7012`) | `a = 6,378,249.145 m`, `1/f = 293.465` | EPSG Registry, retrieved 2026-12-05. **VERIFIED.** |
| Ellipsoid: Clarke 1866 (`EPSG:7008`) | `a = 6,378,206.4 m`, `1/f = 294.9786982` | EPSG Registry, retrieved 2026-12-05. **VERIFIED.** |
| Ellipsoid: Bessel 1841 (`EPSG:7004`) | `a = 6,377,397.155 m`, `1/f = 299.15281285` | EPSG Registry, retrieved 2026-12-05. **VERIFIED.** |
| Ellipsoid: Airy 1830 (`EPSG:7001`) | `a = 6,377,563.396 m`, `1/f = 299.3249646` | EPSG Registry, retrieved 2026-12-05. **VERIFIED.** |
| Ellipsoid: International 1924 (`EPSG:7022`) | `a = 6,378,388.0 m`, `1/f = 297.0` | EPSG Registry, retrieved 2026-12-05. **VERIFIED.** |
| Minna / Nigeria West Belt (`EPSG:26391`) | TM, `φ₀=4°N`, `λ₀=4°30'E`, `k₀=0.99975`, `FE=230,738.26 m`, `FN=0` | EPSG Registry, retrieved 2026-12-05. **VERIFIED.** |
| Minna / Nigeria Mid Belt (`EPSG:26392`) | TM, `φ₀=4°N`, `λ₀=8°30'E`, `k₀=0.99975`, `FE=670,553.98 m`, `FN=0` | EPSG Registry, retrieved 2026-12-05. **VERIFIED.** |
| Minna / Nigeria East Belt (`EPSG:26393`) | TM, `φ₀=4°N`, `λ₀=12°30'E`, `k₀=0.99975`, `FE=1,110,369.70 m`, `FN=0` | EPSG Registry, retrieved 2026-12-05. **VERIFIED.** |
| Minna / UTM 31N (`EPSG:26331`) & 32N (`EPSG:26332`) | TM, `φ₀=0°`, `λ₀=3°E / 9°E`, `k₀=0.9996`, `FE=500,000 m`, `FN=0` | EPSG Registry, retrieved 2026-12-05. **VERIFIED.** |
| WGS 84 / UTM 31N–33N (`EPSG:32631`–`32633`) | TM, `φ₀=0°`, `λ₀=3°E / 9°E / 15°E`, `k₀=0.9996`, `FE=500,000 m`, `FN=0` | EPSG Registry, retrieved 2026-12-05. **VERIFIED.** |
| Minna to WGS 84 (2) (`EPSG:1168`) | 3-param: `ΔX=-92, ΔY=-93, ΔZ=122 m` (±15 m accuracy, Nigeria) | EPSG / DMA TR8350.2, retrieved 2026-12-05. **VERIFIED.** |
| Minna to WGS 84 (3) (`EPSG:1754`) | 7-param Position Vector: `ΔX=-111.92, ΔY=-87.85, ΔZ=114.50 m, rX=1.875″, rY=0.202″, rZ=0.219″, dS=0.032 ppm` (Niger Delta) | EPSG Registry, retrieved 2026-12-05. **VERIFIED.** |
| Minna to WGS 84 (7) (`EPSG:1821`) | 3-param: `ΔX=-88.98, ΔY=-83.23, ΔZ=113.55 m` (Offshore OML 99–102, OPL 222–223) | EPSG Registry, retrieved 2026-12-05. **VERIFIED.** |
| Fonts (Barlow Condensed, IBM Plex Mono) | WOFF2 Latin subsets self-hosted in `assets/fonts/` | Fontsource (`@fontsource/barlow-condensed`, `@fontsource/ibm-plex-mono`, SIL OFL 1.1). **VERIFIED.** |

## Bibliography

- Bannister, A., Raymond, S., and Baker, R. *Surveying*. 7th ed. Pearson, 1998.
- Ghilani, Charles D. *Elementary Surveying: An Introduction to Geomatics*. 15th ed. Pearson, 2017.
- Golub, Gene H. and Charles F. Van Loan. *Matrix Computations*. 4th ed. Johns Hopkins University Press, 2013.
- IOGP. *Geomatics Guidance Note 7, part 2: Coordinate Conversions and Transformations including Formulas* (Pub. 373-7-2).
- Karney, C. F. F. "Transverse Mercator with an accuracy of a few nanometers." *Journal of Geodesy* 85(8), 2011.
- NIST Special Publication 811, *Guide for the Use of the International System of Units (SI)*, 2008.
- Schofield, W. and Breach, M. *Engineering Surveying*. 6th ed. Butterworth-Heinemann, 2020.
- Uren, J. and Price, W. F. *Surveying for Engineers*. 5th ed. Palgrave Macmillan, 2010.
