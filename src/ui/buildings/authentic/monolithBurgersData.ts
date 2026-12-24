/** Script 210, views 810, 360 and 710: the menu of Monolith Burgers. */
import { sierraLine, sierraLines } from '../../authentic/sierraText';
import type { ShopGood, ShopLayout } from './AuthenticShop';

export const MONOLITH_LAYOUT: ShopLayout = {
  buildingId: 'burger_palace',
  folder: 'monolith_burgers',
  pictureFolder: 'counter',
  slug: 'monolith',
  windowTestId: 'authentic-monolith-burgers',
  itemTestId: 'menu-item',
  isParadingGoods: true,
  greetings: sierraLines('210', 0, 19),
  thanks: sierraLines('210', 20, 54),
  notEnoughCash: sierraLine('210', 55),
  colors: { color: '#682028', shadow: '#e0c898' },
  lineWidth: 102,
  clerkTop: 0,
  display: { left: 0, top: 57 },
};

export const MONOLITH_MENU: Omit<ShopGood, 'price'>[] = [
  { id: 'hamburger', label: 'Hamburgers', left: 10, top: 33, hotkey: '1', picture: 'food_hamburger' },
  { id: 'cheeseburger', label: 'Cheeseburger', left: 10, top: 45, hotkey: '2', picture: 'food_cheeseburger' },
  { id: 'astro_chicken', label: 'Astro Chicken', left: 75, top: 63, hotkey: '3', picture: 'food_chicken' },
  { id: 'fries', label: 'Fries', left: 75, top: 74, hotkey: '4', picture: 'food_fries' },
  { id: 'shake', label: 'Shakes', left: 75, top: 86, hotkey: '5', picture: 'food_shake' },
  { id: 'cola', label: 'Colas', left: 75, top: 97, hotkey: '6', picture: 'food_cola' },
];
