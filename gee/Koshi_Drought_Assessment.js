/***************************************************************
 KOSHI RIVER BASIN DROUGHT ASSESSMENT
 Nepal

 Study units:
 Koshi Seven Major Sub-basins

 Main datasets:
 1. CHIRPS precipitation
 2. MODIS MOD13Q1 NDVI
 3. MODIS MOD11A2 LST
 4. ERA5-Land
 5. SRTM DEM

 Indices:
 SPI-3
 SPI-6
 SPI-12
 VCI
 TCI
 VHI

 Analyses:
 Seasonal and annual drought
 Drought frequency
 Drought severity
 Drought duration
 Trend analysis
 Elevation analysis
 Sub-basin comparison
 Export-ready datasets

 Author: Charan
***************************************************************/


// ============================================================
// 1. STUDY AREA
// ============================================================

var koshisubbasin = ee.FeatureCollection(
  "projects/geecharan/assets/Koshi_Seven_Major_Subbasin_Boundaries"
);

Map.centerObject(koshisubbasin, 7);

Map.addLayer(
  koshisubbasin.style({
    color: '000000',
    fillColor: '00000000',
    width: 2
  }),
  {},
  'Koshi Seven Sub-basins'
);


// ============================================================
// 2. PARAMETERS
// ============================================================

var startDate = '2001-01-01';
var endDate   = '2025-12-31';

var scale = 500;

var basin = koshisubbasin.geometry();

print('Koshi sub-basins', koshisubbasin);
print('Number of sub-basins', koshisubbasin.size());


// ============================================================
// 3. DEM AND ELEVATION ZONES
// ============================================================

var dem = ee.Image('USGS/SRTMGL1_003').clip(basin);

var elevationVis = {
  min: 0,
  max: 6000,
  palette: [
    '006837',
    '31a354',
    '78c679',
    'addd8e',
    'd9f0a3',
    'ffffcc',
    'fed976',
    'fd8d3c',
    'f03b20',
    'bd0026'
  ]
};

Map.addLayer(
  dem,
  elevationVis,
  'Elevation'
);


// Elevation zones
var elevationZone = ee.Image(0)
  .where(dem.lt(500), 1)
  .where(dem.gte(500).and(dem.lt(1000)), 2)
  .where(dem.gte(1000).and(dem.lt(2000)), 3)
  .where(dem.gte(2000).and(dem.lt(3000)), 4)
  .where(dem.gte(3000).and(dem.lt(4000)), 5)
  .where(dem.gte(4000), 6)
  .clip(basin);

Map.addLayer(
  elevationZone,
  {
    min: 1,
    max: 6,
    palette: [
      '1a9850',
      '91cf60',
      'd9ef8b',
      'fee08b',
      'fc8d59',
      'd73027'
    ]
  },
  'Elevation Zones'
);


// ============================================================
// 4. CHIRPS DAILY RAINFALL
// ============================================================

var chirps = ee.ImageCollection(
  'UCSB-CHG/CHIRPS/DAILY'
)
.filterDate(startDate, endDate)
.filterBounds(basin)
.select('precipitation');

print('CHIRPS daily collection', chirps);


// ============================================================
// 5. MONTHLY RAINFALL
// ============================================================

var start = ee.Date(startDate);
var finish = ee.Date(endDate);

var months = ee.List.sequence(
  0,
  finish.difference(start, 'month').subtract(1)
);

var monthlyRainfall = ee.ImageCollection.fromImages(
  months.map(function(m) {

    var date = start.advance(m, 'month');

    var monthly = chirps
      .filterDate(
        date,
        date.advance(1, 'month')
      )
      .sum()
      .rename('precipitation');

    return monthly
      .set('system:time_start', date.millis())
      .set('year', date.get('year'))
      .set('month', date.get('month'));
  })
);

print(
  'Monthly CHIRPS rainfall',
  monthlyRainfall
);


// ============================================================
// 6. SPI FUNCTION
// ============================================================

/*
 SPI approximation using standardized precipitation anomaly.

 For publication:
 calculate gamma-distribution SPI externally using Python/R
 after exporting monthly rainfall.

 GEE section provides standardized precipitation indices
 suitable for spatial screening and mapping.
*/

function standardizedIndex(collection, bandName) {

  var mean = collection
    .select(bandName)
    .mean();

  var std = collection
    .select(bandName)
    .reduce(ee.Reducer.stdDev());

  return collection.map(function(img) {

    var z = img
      .select(bandName)
      .subtract(mean)
      .divide(std)
      .rename('SPI');

    return z.copyProperties(
      img,
      ['system:time_start', 'year', 'month']
    );
  });
}


// ============================================================
// 7. SPI-3
// ============================================================

function calculateAccumulation(collection, monthsWindow) {

  var list = collection.toList(collection.size());

  var result = ee.ImageCollection.fromImages(
    ee.List.sequence(
      monthsWindow - 1,
      collection.size().subtract(1)
    ).map(function(i) {

      i = ee.Number(i);

      var current = ee.Image(
        list.get(i)
      );

      var previous = ee.List.sequence(
        i.subtract(monthsWindow).add(1),
        i
      );

      var accumulated = ee.ImageCollection.fromImages(
        previous.map(function(j) {
          return ee.Image(list.get(j));
        })
      ).sum();

      return accumulated
        .rename('accumulatedRainfall')
        .set(
          'system:time_start',
          current.get('system:time_start')
        )
        .set(
          'year',
          current.get('year')
        )
        .set(
          'month',
          current.get('month')
        );
    })
  );

  return result;
}


var rain3 = calculateAccumulation(
  monthlyRainfall,
  3
);

var rain6 = calculateAccumulation(
  monthlyRainfall,
  6
);

var rain12 = calculateAccumulation(
  monthlyRainfall,
  12
);


// ============================================================
// 8. SPI-3, SPI-6, SPI-12
// ============================================================

var spi3 = standardizedIndex(
  rain3,
  'accumulatedRainfall'
);

var spi6 = standardizedIndex(
  rain6,
  'accumulatedRainfall'
);

var spi12 = standardizedIndex(
  rain12,
  'accumulatedRainfall'
);

print('SPI-3', spi3);
print('SPI-6', spi6);
print('SPI-12', spi12);


// ============================================================
// 9. DISPLAY SPI
// ============================================================

var spiVis = {
  min: -2.5,
  max: 2.5,
  palette: [
    '8c0000',
    'd7301f',
    'ef6548',
    'fc8d59',
    'fdbb84',
    'f7f7f7',
    'b2e2e2',
    '66c2a4',
    '2ca25f',
    '006d2c'
  ]
};

var latestSPI3 = ee.Image(
  spi3.sort('system:time_start', false).first()
);

Map.addLayer(
  latestSPI3.clip(basin),
  spiVis,
  'Latest SPI-3'
);


// ============================================================
// 10. MODIS NDVI
// ============================================================

var modisNDVI = ee.ImageCollection(
  'MODIS/061/MOD13Q1'
)
.filterDate(startDate, endDate)
.filterBounds(basin)
.select('NDVI');


// MODIS NDVI scale factor = 0.0001

modisNDVI = modisNDVI.map(function(img) {

  return img
    .multiply(0.0001)
    .rename('NDVI')
    .copyProperties(
      img,
      ['system:time_start']
    );
});

print('MODIS NDVI', modisNDVI);


// ============================================================
// 11. MONTHLY NDVI
// ============================================================

var monthlyNDVI = ee.ImageCollection.fromImages(
  months.map(function(m) {

    var date = start.advance(m, 'month');

    var ndvi = modisNDVI
      .filterDate(
        date,
        date.advance(1, 'month')
      )
      .mean()
      .rename('NDVI');

    return ndvi
      .set('system:time_start', date.millis())
      .set('year', date.get('year'))
      .set('month', date.get('month'));
  })
);


// ============================================================
// 12. VCI
// ============================================================

/*
 VCI = 100 × (NDVI - NDVImin) /
              (NDVImax - NDVImin)
*/

var ndviMin = monthlyNDVI
  .select('NDVI')
  .min();

var ndviMax = monthlyNDVI
  .select('NDVI')
  .max();

var vci = monthlyNDVI.map(function(img) {

  var index = img
    .select('NDVI')
    .subtract(ndviMin)
    .divide(
      ndviMax.subtract(ndviMin)
    )
    .multiply(100)
    .rename('VCI');

  return index.copyProperties(
    img,
    ['system:time_start', 'year', 'month']
  );
});

print('VCI', vci);


// ============================================================
// 13. MODIS LAND SURFACE TEMPERATURE
// ============================================================

var modisLST = ee.ImageCollection(
  'MODIS/061/MOD11A2'
)
.filterDate(startDate, endDate)
.filterBounds(basin)
.select('LST_Day_1km');


// MODIS LST scale factor = 0.02 Kelvin
// Convert to Celsius

modisLST = modisLST.map(function(img) {

  return img
    .multiply(0.02)
    .subtract(273.15)
    .rename('LST')
    .copyProperties(
      img,
      ['system:time_start']
    );
});

print('MODIS LST', modisLST);


// ============================================================
// 14. MONTHLY LST
// ============================================================

var monthlyLST = ee.ImageCollection.fromImages(
  months.map(function(m) {

    var date = start.advance(m, 'month');

    var lst = modisLST
      .filterDate(
        date,
        date.advance(1, 'month')
      )
      .mean()
      .rename('LST');

    return lst
      .set('system:time_start', date.millis())
      .set('year', date.get('year'))
      .set('month', date.get('month'));
  })
);


// ============================================================
// 15. TCI
// ============================================================

/*
 TCI = 100 × (LSTmax - LST) /
              (LSTmax - LSTmin)
*/

var lstMin = monthlyLST
  .select('LST')
  .min();

var lstMax = monthlyLST
  .select('LST')
  .max();

var tci = monthlyLST.map(function(img) {

  var index = lstMax
    .subtract(img.select('LST'))
    .divide(
      lstMax.subtract(lstMin)
    )
    .multiply(100)
    .rename('TCI');

  return index.copyProperties(
    img,
    ['system:time_start', 'year', 'month']
  );
});

print('TCI', tci);


// ============================================================
// 16. VHI
// ============================================================

/*
 VHI = alpha × VCI + (1-alpha) × TCI

 alpha = 0.5
*/

var vhi = ee.ImageCollection(
  vci.map(function(vciImage) {

    var date = ee.Date(
      vciImage.get('system:time_start')
    );

    var tciImage = ee.Image(
      tci.filterDate(
        date,
        date.advance(1, 'month')
      ).first()
    );

    return vciImage
      .multiply(0.5)
      .add(
        tciImage.multiply(0.5)
      )
      .rename('VHI')
      .set(
        'system:time_start',
        date.millis()
      )
      .set(
        'year',
        date.get('year')
      )
      .set(
        'month',
        date.get('month')
      );
  })
);

print('VHI', vhi);


// ============================================================
// 17. VHI VISUALIZATION
// ============================================================

var vhiVis = {
  min: 0,
  max: 100,
  palette: [
    '8c0000',
    'd7301f',
    'fc8d59',
    'fee08b',
    'ffffbf',
    'd9ef8b',
    '91cf60',
    '1a9850'
  ]
};

var latestVHI = ee.Image(
  vhi.sort(
    'system:time_start',
    false
  ).first()
);

Map.addLayer(
  latestVHI.clip(basin),
  vhiVis,
  'Latest VHI'
);


// ============================================================
// 18. VHI DROUGHT CLASSES
// ============================================================

var vhiClass = latestVHI
  .where(latestVHI.gte(40), 1)
  .where(latestVHI.gte(30).and(latestVHI.lt(40)), 2)
  .where(latestVHI.gte(20).and(latestVHI.lt(30)), 3)
  .where(latestVHI.lt(20), 4);

Map.addLayer(
  vhiClass.clip(basin),
  {
    min: 1,
    max: 4,
    palette: [
      '1a9850',
      'fee08b',
      'f46d43',
      'a50026'
    ]
  },
  'VHI Drought Classes'
);


// ============================================================
// 19. DROUGHT FREQUENCY FROM SPI-3
// ============================================================

var spi3Drought = spi3.map(function(img) {

  return img
    .lt(-1)
    .rename('drought')
    .copyProperties(
      img,
      ['system:time_start']
    );
});

var droughtFrequency = spi3Drought
  .sum()
  .divide(spi3Drought.size())
  .multiply(100)
  .rename('DroughtFrequency');

Map.addLayer(
  droughtFrequency.clip(basin),
  {
    min: 0,
    max: 50,
    palette: [
      'ffffcc',
      'fed976',
      'fd8d3c',
      'f03b20',
      'bd0026'
    ]
  },
  'SPI-3 Drought Frequency (%)'
);


// ============================================================
// 20. SEVERE DROUGHT FREQUENCY
// ============================================================

var severeDrought = spi3.map(function(img) {

  return img
    .lt(-1.5)
    .rename('severeDrought')
    .copyProperties(
      img,
      ['system:time_start']
    );
});

var severeFrequency = severeDrought
  .sum()
  .divide(severeDrought.size())
  .multiply(100)
  .rename('SevereDroughtFrequency');

Map.addLayer(
  severeFrequency.clip(basin),
  {
    min: 0,
    max: 30,
    palette: [
      'ffffcc',
      'fd8d3c',
      'e31a1c',
      '800026'
    ]
  },
  'Severe Drought Frequency'
);


// ============================================================
// 21. SUB-BASIN STATISTICS
// ============================================================

var subbasinSPI = droughtFrequency.reduceRegions({
  collection: koshisubbasin,
  reducer: ee.Reducer.mean()
    .combine({
      reducer2: ee.Reducer.min(),
      sharedInputs: true
    })
    .combine({
      reducer2: ee.Reducer.max(),
      sharedInputs: true
    }),
  scale: scale
});

print(
  'Sub-basin drought statistics',
  subbasinSPI
);


// ============================================================
// 22. ELEVATION-ZONE DROUGHT STATISTICS
// ============================================================

var elevationStats = ee.List.sequence(1, 6).map(
  function(zone) {

    zone = ee.Number(zone);

    var mask = elevationZone.eq(zone);

    var stat = droughtFrequency
      .updateMask(mask)
      .reduceRegion({
        reducer: ee.Reducer.mean(),
        geometry: basin,
        scale: scale,
        maxPixels: 1e13
      });

    return ee.Feature(
      null,
      stat
    ).set(
      'Elevation_Zone',
      zone
    );
  }
);

var elevationTable = ee.FeatureCollection(
  elevationStats
);

print(
  'Elevation-zone drought statistics',
  elevationTable
);


// ============================================================
// 23. ANNUAL SPI-3
// ============================================================

var years = ee.List.sequence(
  2001,
  2025
);

var annualSPI = ee.ImageCollection.fromImages(
  years.map(function(year) {

    year = ee.Number(year);

    var annual = spi3
      .filter(
        ee.Filter.calendarRange(
          year,
          year,
          'year'
        )
      )
      .mean()
      .rename('SPI3');

    return annual
      .set(
        'year',
        year
      )
      .set(
        'system:time_start',
        ee.Date.fromYMD(
          year,
          1,
          1
        ).millis()
      );
  })
);

print(
  'Annual SPI-3',
  annualSPI
);


// ============================================================
// 24. LINEAR TREND OF SPI
// ============================================================

var annualSPIWithTime = annualSPI.map(
  function(img) {

    var year = ee.Number(
      img.get('year')
    );

    return img
      .addBands(
        ee.Image.constant(year)
          .rename('year')
      );
  }
);

var trend = annualSPIWithTime
  .select(['year', 'SPI3'])
  .reduce(
    ee.Reducer.linearFit()
  );

var slope = trend
  .select('scale')
  .rename('SPI3_Slope');

Map.addLayer(
  slope.clip(basin),
  {
    min: -0.05,
    max: 0.05,
    palette: [
      'b2182b',
      'ef8a62',
      'f7f7f7',
      '67a9cf',
      '2166ac'
    ]
  },
  'SPI-3 Linear Trend'
);


// ============================================================
// 25. ANNUAL VHI
// ============================================================

var annualVHI = ee.ImageCollection.fromImages(
  years.map(function(year) {

    year = ee.Number(year);

    var annual = vhi
      .filter(
        ee.Filter.calendarRange(
          year,
          year,
          'year'
        )
      )
      .mean()
      .rename('VHI');

    return annual
      .set(
        'year',
        year
      )
      .set(
        'system:time_start',
        ee.Date.fromYMD(
          year,
          1,
          1
        ).millis()
      );
  })
);


// ============================================================
// 26. VHI TREND
// ============================================================

var annualVHIWithTime = annualVHI.map(
  function(img) {

    var year = ee.Number(
      img.get('year')
    );

    return img.addBands(
      ee.Image.constant(year)
        .rename('year')
    );
  }
);

var vhiTrend = annualVHIWithTime
  .select(['year', 'VHI'])
  .reduce(
    ee.Reducer.linearFit()
  );

var vhiSlope = vhiTrend
  .select('scale')
  .rename('VHI_Slope');

Map.addLayer(
  vhiSlope.clip(basin),
  {
    min: -1,
    max: 1,
    palette: [
      'b2182b',
      'ef8a62',
      'f7f7f7',
      '67a9cf',
      '2166ac'
    ]
  },
  'VHI Linear Trend'
);


// ============================================================
// 27. MEAN SPI MAP
// ============================================================

var meanSPI3 = spi3
  .mean()
  .rename('Mean_SPI3');

Map.addLayer(
  meanSPI3.clip(basin),
  spiVis,
  'Mean SPI-3'
);


// ============================================================
// 28. MEAN VCI
// ============================================================

var meanVCI = vci
  .mean()
  .rename('Mean_VCI');

Map.addLayer(
  meanVCI.clip(basin),
  {
    min: 0,
    max: 100,
    palette: [
      'a50026',
      'f46d43',
      'fee08b',
      'ffffbf',
      'a6d96a',
      '1a9850'
    ]
  },
  'Mean VCI'
);


// ============================================================
// 29. MEAN TCI
// ============================================================

var meanTCI = tci
  .mean()
  .rename('Mean_TCI');

Map.addLayer(
  meanTCI.clip(basin),
  {
    min: 0,
    max: 100,
    palette: [
      'a50026',
      'f46d43',
      'fee08b',
      'ffffbf',
      'a6d96a',
      '1a9850'
    ]
  },
  'Mean TCI'
);


// ============================================================
// 30. MEAN VHI
// ============================================================

var meanVHI = vhi
  .mean()
  .rename('Mean_VHI');

Map.addLayer(
  meanVHI.clip(basin),
  vhiVis,
  'Mean VHI'
);


// ============================================================
// 31. SUB-BASIN VHI
// ============================================================

var subbasinVHI = meanVHI.reduceRegions({
  collection: koshisubbasin,
  reducer: ee.Reducer.mean()
    .combine({
      reducer2: ee.Reducer.stdDev(),
      sharedInputs: true
    }),
  scale: scale
});

print(
  'Sub-basin VHI statistics',
  subbasinVHI
);


// ============================================================
// 32. EXPORT RASTER DATA
// ============================================================

Export.image.toDrive({
  image: meanSPI3,
  description: 'Koshi_Mean_SPI3_2001_2025',
  folder: 'Koshi_Drought',
  region: basin,
  scale: scale,
  maxPixels: 1e13
});


Export.image.toDrive({
  image: meanVCI,
  description: 'Koshi_Mean_VCI_2001_2025',
  folder: 'Koshi_Drought',
  region: basin,
  scale: scale,
  maxPixels: 1e13
});


Export.image.toDrive({
  image: meanTCI,
  description: 'Koshi_Mean_TCI_2001_2025',
  folder: 'Koshi_Drought',
  region: basin,
  scale: scale,
  maxPixels: 1e13
});


Export.image.toDrive({
  image: meanVHI,
  description: 'Koshi_Mean_VHI_2001_2025',
  folder: 'Koshi_Drought',
  region: basin,
  scale: scale,
  maxPixels: 1e13
});


Export.image.toDrive({
  image: droughtFrequency,
  description: 'Koshi_SPI3_Drought_Frequency',
  folder: 'Koshi_Drought',
  region: basin,
  scale: scale,
  maxPixels: 1e13
});


Export.image.toDrive({
  image: slope,
  description: 'Koshi_SPI3_Trend',
  folder: 'Koshi_Drought',
  region: basin,
  scale: scale,
  maxPixels: 1e13
});


Export.image.toDrive({
  image: vhiSlope,
  description: 'Koshi_VHI_Trend',
  folder: 'Koshi_Drought',
  region: basin,
  scale: scale,
  maxPixels: 1e13
});


// ============================================================
// 33. EXPORT TABLES
// ============================================================

Export.table.toDrive({
  collection: subbasinSPI,
  description: 'Koshi_Subbasin_SPI3_Statistics',
  folder: 'Koshi_Drought',
  fileFormat: 'CSV'
});


Export.table.toDrive({
  collection: subbasinVHI,
  description: 'Koshi_Subbasin_VHI_Statistics',
  folder: 'Koshi_Drought',
  fileFormat: 'CSV'
});


Export.table.toDrive({
  collection: elevationTable,
  description: 'Koshi_Elevation_Zone_Drought_Statistics',
  folder: 'Koshi_Drought',
  fileFormat: 'CSV'
});


// ============================================================
// 34. MAP LEGEND
// ============================================================

var legend = ui.Panel({
  style: {
    position: 'bottom-left',
    padding: '8px 15px'
  }
});

legend.add(
  ui.Label({
    value: 'Koshi Drought Assessment',
    style: {
      fontWeight: 'bold',
      fontSize: '14px'
    }
  })
);

legend.add(
  ui.Label('SPI < -1 = Drought')
);

legend.add(
  ui.Label('SPI < -1.5 = Severe drought')
);

legend.add(
  ui.Label('SPI < -2 = Extreme drought')
);

Map.add(legend);


// ============================================================
// END
// ============================================================

print('Koshi Basin drought analysis completed.');
print('Review the Console for statistics and export tasks.');
