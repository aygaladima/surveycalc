# Sources

This file records formula references and the source of every implemented non-derived constant. No external book text or paid-software code is copied.

## Implemented calculations

| Subject | Source | Use and verification |
| --- | --- | --- |
| Bearing, latitude and departure relationships; traverse adjustment | Ghilani, Charles D., *Elementary Surveying: An Introduction to Geomatics*, 15th ed., Pearson, 2017; Schofield, W. and Breach, M., *Engineering Surveying*, 6th ed., Butterworth-Heinemann, 2020 | Formula references for future comparison. Current tests use transparent hand-calculated cases; specific textbook example numbers have not yet been cross-checked. |
| Coordinate area (shoelace/determinant method) | Ghilani, *Elementary Surveying*, 15th ed., 2017 | Formula reference. The implementation uses the signed sum of successive easting/northing cross-products. |
| Rise-and-fall reduction and arithmetic check | Schofield and Breach, *Engineering Surveying*, 6th ed., 2020; Bannister, A., Raymond, S., and Baker, R., *Surveying*, 7th ed., Pearson, 1998 | Formula references. The implemented test case is hand-calculated and has not yet been matched to a cited textbook example. |
| Matrix operations | Golub, Gene H. and Van Loan, Charles F., *Matrix Computations*, 4th ed., Johns Hopkins University Press, 2013 | Standard matrix algorithm reference for the basic decompositions. The implementation is covered by numerical tests, not by an external benchmark suite. |

## Unit constants

| Constant | Value | Source and status |
| --- | --- | --- |
| International acre | 4,046.8564224 m² | Derived exactly from 43,560 square international feet and the exact international-foot definition (0.3048 m); NIST Special Publication 811, *Guide for the Use of the International System of Units (SI)*, 2008 edition, Appendix B. **Verified.** |
| Hectare | 10,000 m² | SI area unit, exact by definition. **Verified.** |

No ellipsoid, datum shift, projection parameter, geoid value, or official surveying tolerance is currently used. Such definitions must be sourced from EPSG, PROJ, NGA, or another authoritative source and include units, area of use, accuracy, retrieval date, and a verification state before implementation.

## Bibliography

- Bannister, A., Raymond, S., and Baker, R. *Surveying*. 7th ed. Pearson, 1998.
- Ghilani, Charles D. *Elementary Surveying: An Introduction to Geomatics*. 15th ed. Pearson, 2017.
- Golub, Gene H. and Charles F. Van Loan. *Matrix Computations*. 4th ed. Johns Hopkins University Press, 2013.
- National Institute of Standards and Technology. *Guide for the Use of the International System of Units (SI)*. NIST Special Publication 811, 2008.
- Schofield, W. and M. Breach. *Engineering Surveying*. 6th ed. Butterworth-Heinemann, 2020.
