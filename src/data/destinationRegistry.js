/**
 * Centralized DestinationRegistry for Dadi's Kitchen AI — A Taste of India.
 *
 * Coordinates are verified [longitude, latitude] pairs for each city.
 * These are illustrative regional associations, not exclusive historical origin claims.
 */

export const INDIA_VIEW = {
  center: [79.5, 22.8],
  zoom: 4.1,
  pitch: 0,
  bearing: 0,
};

export const DESTINATIONS = [
  {
    id: 'dest-amritsar',
    recipeId: 'demo-sarson-saag',
    title: 'Sarson da Saag & Makki di Roti',
    city: 'Amritsar',
    state: 'Punjab',
    coordinates: [74.8723, 31.634],
    zoom: 9.2,
    pitch: 46,
    bearing: -12,
    attribution: 'Curated regional association',
    image: '/images/sarson-saag.jpg',
    regionalImage: '/images/sarson-saag.jpg',
    story: 'Mustard greens simmered slowly with bathua, ginger, and maize flour—topped generously with homemade white makkhan on cold Punjab mornings.',
    storyteller: 'Harpreet Kaur (Sample entry)',
    audioUrl: null,
  },
  {
    id: 'dest-lucknow',
    recipeId: 'demo-gajar-halwa',
    title: 'Gajar ka Halwa',
    city: 'Lucknow',
    state: 'Uttar Pradesh',
    coordinates: [80.9462, 26.8467],
    zoom: 9.0,
    pitch: 42,
    bearing: 14,
    attribution: 'Curated regional association',
    image: '/images/gajar-halwa.jpg',
    regionalImage: '/images/gajar-halwa.jpg',
    story: 'Deep red winter carrots gently reduced in full-cream milk, desi ghee, and freshly pounded green cardamom until glossy and fragrant.',
    storyteller: 'Kamla Devi (Sample entry)',
    audioUrl: null,
  },
  {
    id: 'dest-ahmedabad',
    recipeId: 'demo-masala-chai',
    title: 'Undhiyu',
    city: 'Ahmedabad',
    state: 'Gujarat',
    coordinates: [72.5714, 23.0225],
    zoom: 9.1,
    pitch: 45,
    bearing: -18,
    attribution: 'Curated regional association',
    image: '/images/hero-cooking.jpg',
    regionalImage: '/images/hero-cooking.jpg',
    story: 'A seasonal winter medley of root vegetables, green garlic, fresh coconut, and fenugreek muthiyas slow-cooked together with aromatic spices.',
    storyteller: 'Curated sample entry',
    audioUrl: null,
  },
  {
    id: 'dest-jaipur',
    recipeId: 'demo-gajar-halwa',
    title: 'Gond ke Laddu',
    city: 'Jaipur',
    state: 'Rajasthan',
    coordinates: [75.7873, 26.9124],
    zoom: 9.1,
    pitch: 44,
    bearing: 10,
    attribution: 'Curated regional association',
    image: '/images/gajar-halwa.jpg',
    regionalImage: '/images/gajar-halwa.jpg',
    story: 'Warming winter sweet made from roasted edible gum, whole wheat flour, jaggery, almonds, and desi ghee to bring strength through cold desert nights.',
    storyteller: 'Curated sample entry',
    audioUrl: null,
  },
  {
    id: 'dest-srinagar',
    recipeId: 'demo-masala-chai',
    title: 'Kahwa',
    city: 'Srinagar',
    state: 'Jammu and Kashmir',
    coordinates: [74.7973, 34.0837],
    zoom: 9.0,
    pitch: 50,
    bearing: -8,
    attribution: 'Curated regional association',
    image: '/images/masala-chai.jpg',
    regionalImage: '/images/masala-chai.jpg',
    story: 'Golden saffron-infused green tea steeped gently in a copper samovar with cinnamon, crushed green cardamom, and slivered almonds.',
    storyteller: 'Curated sample entry',
    audioUrl: null,
  },
  {
    id: 'dest-kolkata',
    recipeId: 'demo-gajar-halwa',
    title: 'Nolen Gurer Payesh',
    city: 'Kolkata',
    state: 'West Bengal',
    coordinates: [88.3639, 22.5726],
    zoom: 9.2,
    pitch: 42,
    bearing: 16,
    attribution: 'Curated regional association',
    image: '/images/gajar-halwa.jpg',
    regionalImage: '/images/gajar-halwa.jpg',
    story: 'Fragrant Gobindobhog rice simmered slowly in reduced milk and winter date-palm jaggery until velvety and amber.',
    storyteller: 'Curated sample entry',
    audioUrl: null,
  },
  {
    id: 'dest-kochi',
    recipeId: 'demo-sarson-saag',
    title: 'Appam and Stew',
    city: 'Kochi',
    state: 'Kerala',
    coordinates: [76.2673, 9.9312],
    zoom: 9.3,
    pitch: 45,
    bearing: -14,
    attribution: 'Curated regional association',
    image: '/images/hero-cooking.jpg',
    regionalImage: '/images/hero-cooking.jpg',
    story: 'Lacy fermented rice hoppers paired with a delicate coconut-milk stew scented with curry leaves, whole peppercorns, and warm spices.',
    storyteller: 'Curated sample entry',
    audioUrl: null,
  },
];

/**
 * Generate a smooth curved GeoJSON LineString arc between two [lon, lat] points.
 */
export function buildGeoJsonArc(from, to, steps = 48) {
  const [x1, y1] = from;
  const [x2, y2] = to;
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2 + Math.hypot(x2 - x1, y2 - y1) * 0.16;

  const coords = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const inv = 1 - t;
    const lon = inv * inv * x1 + 2 * inv * t * mx + t * t * x2;
    const lat = inv * inv * y1 + 2 * inv * t * my + t * t * y2;
    coords.push([lon, lat]);
  }

  return {
    type: 'Feature',
    geometry: {
      type: 'LineString',
      coordinates: coords,
    },
    properties: {},
  };
}
