/**
 * Locally hosted India geographic data (zero external API keys, works offline).
 * Coordinates are [longitude, latitude] in WGS84.
 */

export const MAP_WIDTH = 600;
export const MAP_HEIGHT = 660;

const LON_MIN = 67.5;
const LON_MAX = 98.0;
const LAT_MIN = 6.5;
const LAT_MAX = 37.5;

export function projectCoord([lon, lat]) {
  const x = ((lon - LON_MIN) / (LON_MAX - LON_MIN)) * MAP_WIDTH;
  const y = ((LAT_MAX - lat) / (LAT_MAX - LAT_MIN)) * MAP_HEIGHT;
  return [x, y];
}

// Detailed simplified India boundary polygon in [lon, lat]
export const INDIA_OUTLINE_COORDS = [
  [74.5, 36.8], [76.2, 35.9], [77.8, 35.4], [79.1, 34.4], [79.8, 32.7],
  [78.9, 31.3], [80.8, 30.2], [80.1, 28.8], [82.0, 27.9], [84.3, 27.4],
  [86.9, 26.8], [88.2, 27.8], [89.0, 26.9], [91.6, 26.9], [92.1, 27.8],
  [94.4, 29.1], [96.1, 29.2], [97.3, 28.1], [96.3, 26.8], [94.8, 25.4],
  [94.2, 23.8], [93.1, 22.0], [92.2, 23.8], [90.2, 25.2], [88.8, 24.5],
  [89.0, 21.8], [87.4, 21.5], [85.8, 19.8], [83.2, 17.6], [80.3, 13.0],
  [79.8, 10.3], [77.5, 8.1], [76.2, 9.9], [74.8, 12.9], [73.4, 16.0],
  [72.8, 19.0], [72.6, 21.5], [69.0, 22.3], [68.2, 23.7], [70.0, 24.5],
  [69.8, 26.9], [71.1, 28.0], [73.2, 29.8], [74.5, 31.5], [74.2, 33.4],
  [73.8, 35.1], [74.5, 36.8],
];

export const INDIA_GEOJSON = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      properties: { name: 'India' },
      geometry: {
        type: 'Polygon',
        coordinates: [INDIA_OUTLINE_COORDS],
      },
    },
  ],
};

// Vintage atlas graticule grid lines (lat/lon every 5 degrees)
export const GRATICULE_GEOJSON = {
  type: 'FeatureCollection',
  features: [
    ...[70, 75, 80, 85, 90, 95].map((lon) => ({
      type: 'Feature',
      properties: {},
      geometry: {
        type: 'LineString',
        coordinates: [[lon, 5], [lon, 39]],
      },
    })),
    ...[10, 15, 20, 25, 30, 35].map((lat) => ({
      type: 'Feature',
      properties: {},
      geometry: {
        type: 'LineString',
        coordinates: [[65, lat], [100, lat]],
      },
    })),
  ],
};

export function getIndiaOutlinePath() {
  return INDIA_OUTLINE_COORDS.map((coord, i) => {
    const [x, y] = projectCoord(coord);
    return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(' ') + ' Z';
}

export const ORIGIN_CITY = {
  name: 'New Delhi',
  coordinates: [77.209, 28.6139],
};

export function buildCurvedPath(fromCoord, toCoord) {
  const [x1, y1] = projectCoord(fromCoord);
  const [x2, y2] = projectCoord(toCoord);
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2 - Math.hypot(x2 - x1, y2 - y1) * 0.25;
  return `M${x1.toFixed(1)},${y1.toFixed(1)} Q${mx.toFixed(1)},${my.toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}`;
}
