// Реестр категорий: у каждой — отдельный JSON-файл, который подгружается лениво.
// colors: [основной, вторичный, акцент] — для карточек и заглушек иллюстраций.
export const CATEGORIES = [
  { id: 'animals',  icon: 'paw',      colors: ['#183B2B', '#71966B', '#D5A66C'], load: () => import('./animals.json') },
  { id: 'plants',   icon: 'leaf',     colors: ['#2C5E3E', '#8DB27E', '#E9E4D5'], load: () => import('./plants.json') },
  { id: 'fungi',    icon: 'mushroom', colors: ['#7A4E24', '#D5A66C', '#E9E4D5'], load: () => import('./fungi.json') },
  { id: 'ancient',  icon: 'spiral',   colors: ['#4F4128', '#B8935A', '#E9E4D5'], load: () => import('./ancient.json') },
  { id: 'extinct',  icon: 'bone',     colors: ['#33402D', '#8A6B3E', '#D5A66C'], load: () => import('./extinct.json') },
  { id: 'micro',    icon: 'cell',     colors: ['#1F5F5B', '#71966B', '#E9E4D5'], load: () => import('./micro.json') },
  { id: 'bacteria', icon: 'rod',      colors: ['#3E5A2F', '#A5B96B', '#D5A66C'], load: () => import('./bacteria.json') },
  { id: 'viruses',  icon: 'virus',    colors: ['#27363A', '#71966B', '#D5A66C'], load: () => import('./viruses.json') },
];

export const CATEGORY_BY_ID = Object.fromEntries(CATEGORIES.map((c) => [c.id, c]));
