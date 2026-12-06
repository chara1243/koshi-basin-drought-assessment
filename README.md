# Koshi River Basin Drought Assessment, Nepal

## Overview

This project assesses meteorological and vegetation-related drought patterns across the seven major sub-basins of the Koshi River Basin, Nepal, using Google Earth Engine.

The analysis covers 2001–2025 and integrates satellite-derived precipitation, vegetation indices, land surface temperature, and topographic information.

## Study Area

Koshi River Basin, Nepal.

Study units:
- Seven major Koshi sub-basins.
- Elevation zones ranging from below 500 m to above 4,000 m.

## Objectives

1. Assess meteorological drought using standardized precipitation indices.
2. Evaluate vegetation conditions using VCI.
3. Assess thermal stress using TCI.
4. Integrate vegetation and thermal conditions using VHI.
5. Examine drought frequency and severity.
6. Investigate temporal drought trends.
7. Compare drought characteristics across sub-basins and elevation zones.

## Datasets

| Dataset | Application |
|---|---|
| CHIRPS Daily | Precipitation |
| MODIS MOD13Q1 | NDVI |
| MODIS MOD11A2 | Land Surface Temperature |
| SRTM DEM | Elevation |

## Drought Indices

- SPI-3
- SPI-6
- SPI-12
- Vegetation Condition Index (VCI)
- Temperature Condition Index (TCI)
- Vegetation Health Index (VHI)

## Analytical Components

- Monthly and annual drought analysis
- Drought frequency mapping
- Severe drought frequency
- Sub-basin comparison
- Elevation-zone assessment
- Linear trend analysis
- Raster and CSV exports

## Software

Google Earth Engine JavaScript API.

## Repository Structure

```text
Koshi-Basin-Drought-Assessment/
│
├── gee/
│   └── Koshi_Drought_Assessment.js
│
├── docs/
├── outputs/
├── README.md
├── LICENSE
└── CITATION.cff
```

## How to Run

1. Open https://code.earthengine.google.com/
2. Copy the JavaScript script from the gee folder.
3. Update the study-area asset path if required.
4. Run the script in Google Earth Engine.
5. Review the map layers and Console outputs.
6. Start the required export tasks from the Tasks panel.

## Author

Charan Bhattarai

## License

MIT License, subject to the licensing terms of the datasets used.

## Citation

If you use this repository, please cite the project and its associated research publication when available.
