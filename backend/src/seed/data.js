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
  ['Aarav Sharma', 'Bengaluru', '560034', '14, 5th Cross, Koramangala'],
  ['Ananya Reddy', 'Hyderabad', '500081', 'Flat 302, Cyber Towers, Madhapur'],
  ['Rohan Mehta', 'Mumbai', '400050', '22, Hill Road, Bandra West'],
  ['Priya Patel', 'Ahmedabad', '380015', '9, Satellite Road, Jodhpur'],
  ['Kabir Singh', 'New Delhi', '110024', 'B-42, Lajpat Nagar II'],
  ['Isha Gupta', 'Noida', '201301', 'Tower 4, Sector 62'],
  ['Arjun Nair', 'Kochi', '682024', '18/45, MG Road, Ernakulam'],
  ['Neha Iyer', 'Chennai', '600017', '7, Usman Road, T. Nagar'],
  ['Vikram Rao', 'Pune', '411057', 'A-12, Hinjewadi Phase 1'],
  ['Diya Joshi', 'Jaipur', '302017', '56, Malviya Nagar'],
  ['Aditya Kulkarni', 'Pune', '411004', '3, FC Road, Shivajinagar'],
  ['Sara Khan', 'Lucknow', '226010', '11, Gomti Nagar'],
  ['Siddharth Varma', 'Visakhapatnam', '530017', '24, Beach Road, MVP Colony'],
  ['Meera Krishnan', 'Coimbatore', '641018', '8, Race Course Road'],
  ['Rahul Verma', 'Gurugram', '122002', 'DLF Phase 3, Block U'],
  ['Pooja Desai', 'Surat', '395007', '402, Vesu Main Road'],
  ['Karthik Subramanian', 'Bengaluru', '560066', '21, Whitefield Main Road'],
  ['Sneha Banerjee', 'Kolkata', '700091', 'Sector V, Salt Lake'],
  ['Manish Agarwal', 'Indore', '452010', '65, Vijay Nagar'],
  ['Kavya Menon', 'Thiruvananthapuram', '695581', 'Technopark Road, Kazhakoottam'],
  ['Harsh Malhotra', 'Chandigarh', '160017', 'SCO 12, Sector 17'],
  ['Tanvi Shah', 'Vadodara', '390007', '5, Alkapuri Society'],
  ['Nikhil Chowdary', 'Vijayawada', '520010', '40-1, Benz Circle'],
  ['Riya Kapoor', 'Mumbai', '400076', '12, Hiranandani Gardens, Powai'],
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
