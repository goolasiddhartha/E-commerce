// Prices are in Indian rupees (INR).
const TAX_RATE = 0.18; // GST
const FREE_SHIPPING_THRESHOLD = 999;
const SHIPPING_FEE = 49;

const round2 = (n) => Math.round(n * 100) / 100;

function calcPrices(items) {
  const itemsPrice = round2(items.reduce((sum, i) => sum + i.price * i.qty, 0));
  const shippingPrice = itemsPrice === 0 || itemsPrice >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE;
  // GST is rounded to whole rupees so totals stay in whole rupees.
  const taxPrice = Math.round(itemsPrice * TAX_RATE);
  const totalPrice = round2(itemsPrice + shippingPrice + taxPrice);
  return { itemsPrice, shippingPrice, taxPrice, totalPrice };
}

module.exports = { calcPrices, TAX_RATE, FREE_SHIPPING_THRESHOLD, SHIPPING_FEE };
