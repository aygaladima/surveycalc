# User guide

## Starting a calculation

Select a calculator from the side navigation, or search for a word such as “area” or “Bowditch.” Every calculator opens with an example that runs immediately. Replace the example values with your field data; results and the working update as you type. If an input is invalid, a plain-language message identifies the issue.

## Input formats

- **Join and polar:** start northing, start easting, bearing, and distance. Bearings accept decimal degrees, three-part DMS (for example `45 30 15`), or quadrant form (for example `N 45 30 E`).
- **Bowditch traverse:** one `station,bearing,distance` row per leg. At least three legs are required. The traverse is balanced by leg length.
- **Coordinate area:** one `point,easting,northing` row per parcel corner. The points must follow the parcel boundary in either direction.
- **Rise and fall:** one `station,BS/IS/FS,staff-reading` row per sight. A foresight at a turning point is followed by a backsight at the same station.

All length values are metres. The level calculator optionally accepts a known closing reduced level and distributes its closure correction equally by completed instrument set-up.

## Results and projects

Use the tabs to switch among inputs, results, and formula working. Copy a result summary, download the result table as CSV, or print the results. A named project stores the current calculator inputs in browser storage. Browser storage is local to this device and browser; export projects as JSON for backup or transfer, then import that file on another browser.

## Offline use

After the hosted app has loaded and its service worker has installed, its application shell can be reused offline. A standalone HTML download is planned for the final release and is not yet provided.

## Important

This tool is for education and checking. Professional or legal work must be verified by a licensed surveyor.
