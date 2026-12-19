export type MenuCategory =
  | "All"
  | "Starters"
  | "Main Course"
  | "Breads"
  | "Beverages"
  | "Desserts";

export interface MenuItem {
  id: string;
  name: string;
  category: Exclude<MenuCategory, "All">;
  price: number;
  popular: boolean;
  veg: boolean;
  image: string;
  description: string;
}

export const TABLE_LABEL = "Dine-in · Table 04";
export const WELCOME_IMAGE = "/images/welcome_spread.jpg";
export const GST_RATE = 0.05;

export const MENU_CATEGORIES: MenuCategory[] = [
  "All",
  "Starters",
  "Main Course",
  "Breads",
  "Beverages",
  "Desserts",
];

export const MENU_ITEMS: MenuItem[] = [
  {
    id: "paneer-tikka",
    name: "Paneer Tikka",
    category: "Starters",
    price: 280,
    popular: true,
    veg: true,
    image: "/images/paneer_tikka.jpg",
    description:
      "Char-grilled cottage cheese cubes marinated in spiced yogurt with peppers and mint chutney.",
  },
  {
    id: "hara-bhara-kabab",
    name: "Hara Bhara Kabab",
    category: "Starters",
    price: 220,
    popular: false,
    veg: true,
    image: "/images/hara_bhara_kabab.jpg",
    description:
      "Crisp spinach, green pea, and potato patties spiced with cumin and topped with cashews.",
  },
  {
    id: "butter-paneer-masala",
    name: "Butter Paneer Masala",
    category: "Main Course",
    price: 340,
    popular: true,
    veg: true,
    image: "/images/butter_paneer_masala.jpg",
    description:
      "Soft paneer simmered in a velvety tomato-cashew gravy finished with butter and fenugreek.",
  },
  {
    id: "veg-biryani",
    name: "Veg Biryani",
    category: "Main Course",
    price: 310,
    popular: true,
    veg: true,
    image: "/images/veg_biryani.jpg",
    description:
      "Fragrant saffron basmati rice slow-cooked with seasonal vegetables, whole spices, and crispy onions.",
  },
  {
    id: "dal-makhani",
    name: "Dal Makhani",
    category: "Main Course",
    price: 270,
    popular: false,
    veg: true,
    image: "/images/dal_makhani.jpg",
    description:
      "Whole black lentils simmered overnight with tomatoes, cream, and roasted garlic.",
  },
  {
    id: "butter-naan",
    name: "Butter Naan",
    category: "Breads",
    price: 65,
    popular: true,
    veg: true,
    image: "/images/butter_naan.jpg",
    description:
      "Hand-stretched tandoori flatbread blistered in a clay oven and brushed with salted butter.",
  },
  {
    id: "fresh-lime-soda",
    name: "Fresh Lime Soda",
    category: "Beverages",
    price: 110,
    popular: false,
    veg: true,
    image: "/images/fresh_lime_soda.jpg",
    description:
      "Sparkling soda with freshly squeezed lime, roasted cumin, and a pinch of black salt.",
  },
  {
    id: "mango-lassi",
    name: "Mango Lassi",
    category: "Beverages",
    price: 145,
    popular: false,
    veg: true,
    image: "/images/mango_lassi.jpg",
    description:
      "Chilled churned yogurt blended with ripe Alphonso mango pulp and green cardamom.",
  },
  {
    id: "gulab-jamun",
    name: "Gulab Jamun",
    category: "Desserts",
    price: 130,
    popular: false,
    veg: true,
    image: "/images/gulab_jamun.jpg",
    description:
      "Two warm khoya dumplings steeped in rose-cardamom syrup with slivered pistachios.",
  },
];

export const INITIAL_CART: Record<string, number> = {
  "paneer-tikka": 1,
  "butter-naan": 1,
};
