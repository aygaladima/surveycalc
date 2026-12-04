# Formula notes

These are concise descriptions of the implemented methods, written for verification. Distances and coordinates are in metres; angles are converted to radians before trigonometric operations. Computation retains double precision and applies display rounding only in the interface.

## Polar point computation

For whole-circle azimuth θ clockwise from north and horizontal distance d:

- ΔN = d cos θ
- ΔE = d sin θ
- N₂ = N₁ + ΔN
- E₂ = E₁ + ΔE

## Bowditch traverse

For each leg with length lᵢ, latitude ΔNᵢ, departure ΔEᵢ, and perimeter P:

- fN = ΣΔNᵢ; fE = ΣΔEᵢ
- Closing error = √(fN² + fE²)
- cNᵢ = −fN(lᵢ/P); cEᵢ = −fE(lᵢ/P)
- Adjusted latitude = ΔNᵢ + cNᵢ; adjusted departure = ΔEᵢ + cEᵢ

The relative precision is reported as 1 : P / closing error. An exact zero error is shown as 1 : ∞.

## Coordinate area

For ordered coordinates (Eᵢ, Nᵢ), including the closing edge from the last point to the first:

- Signed area = ½ Σ(EᵢNᵢ₊₁ − NᵢEᵢ₊₁)
- Parcel area = absolute value of signed area
- Perimeter = sum of horizontal boundary lengths

The sign indicates point order. A strict crossing check warns about self-intersections; it does not repair or reinterpret a boundary.

## Rise and fall levelling

For two consecutive unique ground points, change in reduced level is the previous staff reading minus the next staff reading. Positive change is rise; negative change is fall. A foresight and subsequent backsight on the same change point represent one ground point and are not compared as a rise/fall pair.

- ΣBS − ΣFS = last RL − first RL
- If a known closing RL is supplied, the difference is distributed equally per completed instrument set-up.

The app does not apply a precision-class tolerance because no authorized tolerance profile has been sourced.

## Transit traverse

Latitude corrections are proportional to each leg's absolute latitude divided by the sum of absolute latitudes; departure corrections are proportional to absolute departures. The corrections in each coordinate component sum to the negative of that component's misclosure.

## Height of instrument

- HI = known RL + backsight
- Point RL = HI − intermediate sight or foresight
- ΣBS − ΣFS = last RL − first RL

When a known closing RL is supplied, the closing error is distributed by instrument set-up.

## Two-dimensional transformations

Similarity transformation uses four fitted parameters (two translations and a common scale/rotation matrix). Affine transformation uses six fitted parameters (two translations and a general 2×2 matrix). Parameters are estimated by unweighted least squares from common points; residuals and RMS are reported. This is a planar coordinate transformation and does not perform datum or projection conversion.
