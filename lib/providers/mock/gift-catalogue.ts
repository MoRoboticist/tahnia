import type { GiftItem } from "../gift";

/**
 * Mock gift catalogue: 40 UAE-style e-gift cards from AED 50 to AED 2,000, with
 * placeholder brand names and no real logos (docs/brief.md → MockGiftProvider).
 * Each card starts at its price and can hold more, up to its maximum, so leftover
 * money can go on the card (brief → Leftover money).
 */
const AED = 100;

type Seed = [sku: string, brand: string, category: string, price: number, max: number, popularity: number];

const seeds: Seed[] = [
  ["souq-50", "Souq Lane", "shopping", 50, 2000, 95],
  ["souq-100", "Souq Lane", "shopping", 100, 2000, 92],
  ["souq-250", "Souq Lane", "shopping", 250, 2000, 88],
  ["souq-500", "Souq Lane", "shopping", 500, 2000, 80],
  ["oasis-spa-200", "Oasis Spa", "wellbeing", 200, 2000, 78],
  ["oasis-spa-400", "Oasis Spa", "wellbeing", 400, 2000, 70],
  ["oasis-spa-800", "Oasis Spa", "wellbeing", 800, 2000, 55],
  ["marina-dining-150", "Marina Dining", "dining", 150, 1500, 86],
  ["marina-dining-300", "Marina Dining", "dining", 300, 1500, 82],
  ["marina-dining-600", "Marina Dining", "dining", 600, 1500, 60],
  ["gulf-cinemas-50", "Gulf Screens", "experiences", 50, 500, 74],
  ["gulf-cinemas-100", "Gulf Screens", "experiences", 100, 500, 76],
  ["palm-books-50", "Palm Pages", "books", 50, 1000, 58],
  ["palm-books-150", "Palm Pages", "books", 150, 1000, 52],
  ["falcon-tech-250", "Falcon Tech", "electronics", 250, 2000, 84],
  ["falcon-tech-500", "Falcon Tech", "electronics", 500, 2000, 83],
  ["falcon-tech-1000", "Falcon Tech", "electronics", 1000, 2000, 72],
  ["falcon-tech-2000", "Falcon Tech", "electronics", 2000, 2000, 50],
  ["dune-sports-100", "Dune Sports", "sports", 100, 1500, 64],
  ["dune-sports-300", "Dune Sports", "sports", 300, 1500, 59],
  ["pearl-jewels-500", "Pearl Coast", "jewellery", 500, 2000, 57],
  ["pearl-jewels-1000", "Pearl Coast", "jewellery", 1000, 2000, 49],
  ["pearl-jewels-2000", "Pearl Coast", "jewellery", 2000, 2000, 40],
  ["saffron-kitchen-100", "Saffron Table", "dining", 100, 1000, 79],
  ["saffron-kitchen-250", "Saffron Table", "dining", 250, 1000, 71],
  ["coral-fashion-200", "Coral Threads", "fashion", 200, 2000, 69],
  ["coral-fashion-500", "Coral Threads", "fashion", 500, 2000, 63],
  ["little-stars-100", "Little Stars", "baby", 100, 1500, 66],
  ["little-stars-300", "Little Stars", "baby", 300, 1500, 62],
  ["home-nest-250", "Home Nest", "home", 250, 2000, 61],
  ["home-nest-750", "Home Nest", "home", 750, 2000, 48],
  ["sky-travel-1000", "Sky Lounge Travel", "travel", 1000, 2000, 54],
  ["sky-travel-2000", "Sky Lounge Travel", "travel", 2000, 2000, 45],
  ["desert-adventures-300", "Desert Trails", "experiences", 300, 2000, 67],
  ["desert-adventures-600", "Desert Trails", "experiences", 600, 2000, 51],
  ["bloom-flowers-150", "Bloom Bouquets", "flowers", 150, 1000, 73],
  ["bloom-flowers-300", "Bloom Bouquets", "flowers", 300, 1000, 56],
  ["coffee-house-50", "Bean & Dates", "dining", 50, 500, 90],
  ["fitness-club-500", "Pulse Fitness", "wellbeing", 500, 2000, 47],
  ["music-store-200", "Oud & Keys", "hobbies", 200, 1500, 44],
];

export const mockCatalogue: GiftItem[] = seeds.map(([sku, brand, category, price, max, popularity]) => ({
  sku,
  brand,
  title: `${brand} e-gift card`,
  description: `A digital gift card for ${brand}, delivered by email.`,
  minPriceFils: price * AED,
  maxPriceFils: max * AED,
  imageUrl: "",
  category,
  popularity,
}));
