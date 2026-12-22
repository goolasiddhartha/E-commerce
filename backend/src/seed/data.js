// Seed data for ShopCloud, an electronics & gadgets store.
// Product names, descriptions, prices and photos live in catalog.json and images/
// (fetched once by tools/catalog/fetch-catalog.js).

const categories = [
  { name: 'Smartphones', description: 'The latest phones from Apple, Samsung, Oppo, Vivo and Realme' },
  { name: 'Laptops', description: 'Ultrabooks and creator laptops for work, study and play' },
  { name: 'Tablets', description: 'iPads and Galaxy tabs for reading, drawing and streaming' },
  { name: 'Audio', description: 'Earbuds, headphones and smart speakers', cover: 'Apple AirPods Max Silver' },
  { name: 'Accessories', description: 'Chargers, cases, power banks, wearables and creator gear', cover: 'Apple Watch Series 4 Gold' },
];

// Products shown in the "Featured" strip on the home page.
const featured = [
  'iPhone 13 Pro',
  'Samsung Galaxy S10',
  'Apple MacBook Pro 14 Inch Space Grey',
  'Asus Zenbook Pro Dual Screen Laptop',
  'iPad Mini 2021 Starlight',
  'Apple AirPods Max Silver',
  'Apple MagSafe Battery Pack',
  'Apple Watch Series 4 Gold',
];

// [fullName, city, postalCode, street]
const customers = [
  ['Aarav Sharma', 'San Jose', '95112', '48 Almaden Blvd'],
  ['Emily Carter', 'Austin', '73301', '1200 Congress Ave'],
  ['Rohan Mehta', 'Seattle', '98101', '901 Pine Street'],
  ['Sophia Nguyen', 'San Francisco', '94103', '77 Mission Street'],
  ['Liam Johnson', 'Chicago', '60601', '233 Lake Shore Dr'],
  ['Priya Patel', 'Jersey City', '07302', '15 Exchange Place'],
  ['Noah Williams', 'Denver', '80202', '1600 Larimer St'],
  ['Ananya Reddy', 'Dallas', '75201', '2200 Ross Ave'],
  ['Olivia Brown', 'Boston', '02108', '10 Beacon Street'],
  ['Arjun Nair', 'Atlanta', '30303', '55 Peachtree St'],
  ['Mia Garcia', 'Miami', '33131', '801 Brickell Ave'],
  ['Kabir Singh', 'Houston', '77002', '600 Travis St'],
  ['Ethan Davis', 'Portland', '97205', '1000 SW Broadway'],
  ['Isha Gupta', 'Phoenix', '85004', '2 N Central Ave'],
  ['Ava Martinez', 'Los Angeles', '90012', '350 S Grand Ave'],
  ['Vikram Rao', 'Raleigh', '27601', '150 Fayetteville St'],
  ['Lucas Wilson', 'Minneapolis', '55402', '80 S 8th Street'],
  ['Neha Iyer', 'Sunnyvale', '94086', '444 Mathilda Ave'],
  ['Charlotte Moore', 'Nashville', '37203', '501 Broadway'],
  ['Aditya Kulkarni', 'Pittsburgh', '15222', '600 Grant Street'],
  ['James Anderson', 'Columbus', '43215', '41 S High Street'],
  ['Sara Khan', 'Philadelphia', '19103', '1650 Market Street'],
  ['Benjamin Lee', 'San Diego', '92101', '402 W Broadway'],
  ['Diya Joshi', 'Irvine', '92618', '18 Technology Dr'],
];

const reviewSnippets = [
  [5, 'Battery easily lasts the whole day. Really happy with it.'],
  [5, 'Arrived in two days, well packed and exactly as described.'],
  [4, 'Great build quality. A bit pricey, but worth it.'],
  [5, 'Display is gorgeous and everything feels fast.'],
  [4, 'Does everything I need. Setup took five minutes.'],
  [3, 'Good product, though it gets warm under heavy use.'],
  [5, 'Bought this as a gift and they loved it.'],
  [4, 'Solid upgrade from my old one. Recommended.'],
  [2, 'Works, but the box was damaged on arrival.'],
  [5, 'Best purchase I have made this year.'],
  [4, 'Sound and camera are better than I expected.'],
  [3, 'Decent value. Customer support was helpful.'],
];

module.exports = { categories, featured, customers, reviewSnippets };
