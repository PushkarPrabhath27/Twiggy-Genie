export const CITIES = ['Bengaluru', 'Mumbai', 'Delhi', 'Hyderabad', 'Chennai', 'Pune'];
export const SORT_OPTIONS = [
  { value: 'popularity', label: 'Sort: Popularity' },
  { value: 'rating', label: 'Sort: Rating' },
  { value: 'eta', label: 'Sort: ETA' },
  { value: 'cost_asc', label: 'Sort: Cost low → high' },
  { value: 'cost_desc', label: 'Sort: Cost high → low' },
];
export const CUISINES = ['Biryani', 'Dosa', 'South Indian', 'North Indian', 'Chinese', 'Desserts', 'Spicy'];
export const DIET_OPTIONS = [
  { id: 'veg', label: 'Vegetarian' },
  { id: 'nonveg', label: 'Non-veg' },
  { id: 'jain', label: 'Jain' },
  { id: 'eggetarian', label: 'Eggetarian' },
  { id: 'vegan', label: 'Vegan' },
];
export const ALLERGY_OPTIONS = ['peanut', 'dairy', 'gluten', 'shellfish', 'soy'];
const PHOTO_POOL = [
  '/images/biryani.webp',
  '/images/butter_chicken.webp',
  '/images/chinese.webp',
  '/images/chole_bhature.webp',
  '/images/chowmein.webp',
  '/images/dal_makhani.webp',
  '/images/dessert.webp',
  '/images/dosa.webp',
  '/images/idli.webp',
  '/images/medu_vada.webp',
  '/images/north.webp',
  '/images/paneer.webp',
  '/images/paratha.webp',
  '/images/pav_bhaji.webp',
  '/images/rasmalai.webp',
  '/images/samosa.webp',
  '/images/thali.webp',
  '/images/tikka_masala.webp',
];

function getPreferredImages(name = '', cuisine = '') {
  const s = `${name} ${cuisine}`.toLowerCase();
  if (s.includes('biryani') || s.includes('pulao') || s.includes('hyderabadi')) return ['/images/biryani.webp', '/images/tikka_masala.webp', '/images/butter_chicken.webp', '/images/thali.webp'];
  if (s.includes('dosa')) return ['/images/dosa.webp', '/images/idli.webp', '/images/medu_vada.webp'];
  if (s.includes('idli')) return ['/images/idli.webp', '/images/medu_vada.webp', '/images/dosa.webp'];
  if (s.includes('vada') || s.includes('south') || s.includes('uttapam')) return ['/images/medu_vada.webp', '/images/dosa.webp', '/images/idli.webp'];
  if (s.includes('noodle') || s.includes('chow')) return ['/images/chowmein.webp', '/images/chinese.webp'];
  if (s.includes('manchurian') || s.includes('chinese') || s.includes('fried rice') || s.includes('momos')) return ['/images/chinese.webp', '/images/chowmein.webp'];
  if (s.includes('rasmalai') || s.includes('sweet') || s.includes('kheer')) return ['/images/rasmalai.webp', '/images/dessert.webp'];
  if (s.includes('gulab') || s.includes('brownie') || s.includes('dessert') || s.includes('halwa') || s.includes('jamun')) return ['/images/dessert.webp', '/images/rasmalai.webp'];
  if (s.includes('chole') || s.includes('bhature')) return ['/images/chole_bhature.webp', '/images/paratha.webp', '/images/samosa.webp'];
  if (s.includes('paratha')) return ['/images/paratha.webp', '/images/dal_makhani.webp', '/images/north.webp'];
  if (s.includes('dal') || s.includes('rajma')) return ['/images/dal_makhani.webp', '/images/north.webp', '/images/thali.webp'];
  if (s.includes('pav') || s.includes('bhaji') || s.includes('chaat')) return ['/images/pav_bhaji.webp', '/images/samosa.webp', '/images/chole_bhature.webp'];
  if (s.includes('samosa') || s.includes('snack')) return ['/images/samosa.webp', '/images/pav_bhaji.webp'];
  if (s.includes('thali')) return ['/images/thali.webp', '/images/north.webp', '/images/dal_makhani.webp'];
  if (s.includes('butter chicken') || s.includes('chicken')) return ['/images/butter_chicken.webp', '/images/tikka_masala.webp'];
  if (s.includes('tikka') || s.includes('tandoori')) return ['/images/tikka_masala.webp', '/images/butter_chicken.webp', '/images/paneer.webp'];
  if (s.includes('paneer')) return ['/images/paneer.webp', '/images/north.webp', '/images/dal_makhani.webp'];
  if (s.includes('north')) return ['/images/north.webp', '/images/thali.webp', '/images/dal_makhani.webp', '/images/paratha.webp'];
  return PHOTO_POOL;
}

export function getFoodImage(name = '', cuisine = '') {
  return getPreferredImages(name, cuisine)[0] || PHOTO_POOL[0];
}

export function assignUniqueRestaurantImages(restaurants) {
  const used = new Set();
  const map = new Map();
  const pickOrder = (r) => {
    const idNum = Number(String(r.id || '').replace(/\D/g, '')) || 0;
    const rotated = PHOTO_POOL.slice(idNum % PHOTO_POOL.length).concat(PHOTO_POOL.slice(0, idNum % PHOTO_POOL.length));
    return [...new Set([...getPreferredImages(r.dishes?.[0]?.name, r.cuisine), ...rotated])];
  };
  restaurants.forEach((r, idx) => {
    const candidates = pickOrder(r);
    const unique = candidates.find(img => !used.has(img));
    const chosen = unique || PHOTO_POOL[idx % PHOTO_POOL.length];
    used.add(chosen);
    map.set(r.id, chosen);
  });
  return map;
}
