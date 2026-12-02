import test from 'node:test';
import assert from 'node:assert/strict';
import {
  aggregateVipCustomers,
  buildAbandonedCartWhatsAppMessage,
  calculateCartTotals,
  customersToCsv,
  evaluatePasswordStrength,
  filterAndSortProducts,
  getOrderedRackProducts,
  getRemainingCountdown,
  getSizeStockCount,
  isSizeAvailable,
  normalizePhone,
  ordersToCsv,
  validateCheckoutInput,
} from './commerce';
import type { CartItem, Coupon, OrderRecord, Product } from '../types/zevrn';

const sampleProducts: Product[] = [
  {
    id: 'obsidian-suit',
    slug: 'obsidian-suit',
    name: 'Obsidian Double-Breasted Suit',
    category: 'suits',
    collectionTag: 'Tailoring',
    price: 12999,
    discountPercent: 15,
    description: 'Tailored wool-blend suit.',
    images: ['/img1.jpg'],
    sizes: ['38', '40', '42'],
    unavailableSizes: ['42'],
    sizeStock: { '38': 2, '40': 2, '42': 0 },
    colors: ['Obsidian Black', 'Midnight Charcoal'],
    stock: 4,
    trending: true,
    featured: true,
    bestSeller: true,
    newArrival: false,
    rackOrder: 2,
    published: true,
  },
  {
    id: 'boxy-hoodie',
    slug: 'boxy-hoodie',
    name: '500gsm Heavyweight Hoodie',
    category: 'streetwear',
    collectionTag: 'Drop 04',
    price: 3499,
    discountPercent: 0,
    description: 'Boxy dropped-shoulder hoodie.',
    images: ['/img2.jpg'],
    sizes: ['S', 'M', 'L', 'XL'],
    sizeStock: { S: 3, M: 5, L: 4, XL: 2 },
    colors: ['Washed Charcoal'],
    stock: 14,
    trending: true,
    featured: false,
    newArrival: true,
    rackOrder: 1,
    published: true,
  },
];

test('calculateCartTotals applies percent coupon, referral, and free shipping threshold', () => {
  const items: CartItem[] = [
    {
      productId: 'boxy-hoodie',
      name: '500gsm Heavyweight Hoodie',
      price: 3499,
      image: '/img2.jpg',
      category: 'streetwear',
      size: 'L',
      color: 'Charcoal',
      quantity: 1,
    },
  ];
  const coupon: Coupon = {
    code: 'ZEVRN10',
    discountType: 'percent',
    value: 10,
    minOrder: 1500,
    active: true,
    usageCount: 0,
  };
  const totals = calculateCartTotals(items, coupon, 3000, 149, true);
  assert.equal(totals.subtotal, 3499);
  assert.equal(totals.discount, 350 + 300);
  assert.equal(totals.shippingFee, 149);
  assert.equal(totals.total, 2998);
  assert.equal(totals.freeShippingRemaining, 151);
});

test('filterAndSortProducts filters by category, size, collectionTag, stock, and sorts cleanly', () => {
  const unavailableSizeRes = filterAndSortProducts(sampleProducts, {
    query: '',
    category: 'suits',
    size: '42',
    color: 'all',
    maxPrice: 20000,
    sort: 'price-asc',
  });
  assert.equal(unavailableSizeRes.length, 0);

  const charcoalRes = filterAndSortProducts(sampleProducts, {
    query: '',
    category: 'all',
    size: 'all',
    color: 'charcoal',
    maxPrice: 20000,
    sort: 'newest',
  });
  assert.equal(charcoalRes.length, 2);
  assert.equal(charcoalRes[0].id, 'boxy-hoodie');

  const dropRes = filterAndSortProducts(sampleProducts, {
    query: '',
    category: 'all',
    collectionTag: 'Drop 04',
    inStockOnly: true,
    newArrivalsOnly: true,
    size: 'M',
    maxPrice: 20000,
    sort: 'featured',
  });
  assert.equal(dropRes.length, 1);
  assert.equal(dropRes[0].id, 'boxy-hoodie');

  assert.equal(isSizeAvailable(sampleProducts[0], '40'), true);
  assert.equal(isSizeAvailable(sampleProducts[0], '42'), false);
  assert.equal(getSizeStockCount(sampleProducts[0], '40'), 2);
  assert.equal(getSizeStockCount(sampleProducts[0], '42'), 0);
});

test('getOrderedRackProducts respects explicit rackOrder', () => {
  const ordered = getOrderedRackProducts(sampleProducts);
  assert.equal(ordered[0].id, 'boxy-hoodie');
  assert.equal(ordered[1].id, 'obsidian-suit');
});

test('validateCheckoutInput rejects invalid phone and pincode', () => {
  const invalid = validateCheckoutInput({
    customerName: 'A',
    phone: '12345',
    address: 'Short',
    city: 'D',
    pincode: '1100',
  });
  assert.ok(invalid.customerName);
  assert.ok(invalid.phone);
  assert.ok(invalid.address);
  assert.ok(invalid.city);
  assert.ok(invalid.pincode);

  const valid = validateCheckoutInput({
    customerName: 'Aarav Mehta',
    phone: '+91 98112 34567',
    address: 'B-42 Hauz Khas Enclave, New Delhi',
    city: 'New Delhi',
    pincode: '110016',
  });
  assert.deepEqual(valid, {});
  assert.equal(normalizePhone('+91 98112 34567'), '9811234567');
});

test('evaluatePasswordStrength scores weak to very strong passwords accurately', () => {
  assert.equal(evaluatePasswordStrength('abc').score, 0);
  assert.equal(evaluatePasswordStrength('abcdef').score, 1);
  assert.equal(evaluatePasswordStrength('Abcdefgh').score, 3);
  assert.equal(evaluatePasswordStrength('Zevrn@2026').score, 4);
});

test('aggregateVipCustomers and CSV exporters produce valid outputs', () => {
  const baseOrder: Omit<
    OrderRecord,
    'orderId' | 'customerName' | 'phone' | 'phoneHash' | 'total' | 'status'
  > = {
    address: '12 MG Road',
    city: 'Mumbai',
    pincode: '400001',
    items: [
      {
        productId: 'boxy-hoodie',
        name: '500gsm Heavyweight Hoodie',
        size: 'L',
        color: 'Washed Charcoal',
        quantity: 1,
        unitPrice: 3499,
      },
    ],
    subtotal: 0,
    discount: 0,
    shippingFee: 0,
    paymentMethod: 'COD',
    codStatus: 'collected',
    codConfirmationMethod: 'whatsapp',
    codConfirmed: true,
    createdAt: '2026-11-20T10:00:00.000Z',
    updatedAt: '2026-11-20T10:00:00.000Z',
  };
  const orders: OrderRecord[] = [
    {
      ...baseOrder,
      orderId: 'ZEV-1',
      customerName: 'Rohan Kapoor',
      phone: '9810000001',
      phoneHash: 'hash1',
      total: 24000,
      status: 'delivered',
    },
    {
      ...baseOrder,
      orderId: 'ZEV-2',
      customerName: 'Kabir Shah',
      phone: '9810000002',
      phoneHash: 'hash2',
      total: 5000,
      status: 'delivered',
    },
    {
      ...baseOrder,
      orderId: 'ZEV-3',
      customerName: 'Kabir Shah',
      phone: '9810000002',
      phoneHash: 'hash2',
      total: 50000,
      status: 'cancelled',
    },
  ];

  const vips = aggregateVipCustomers(orders, {
    hash1: {
      phoneHash: 'hash1',
      tags: ['Suit Buyer'],
      notes: 'Prefers 40R',
      updatedAt: '2026-11-20T10:00:00.000Z',
    },
  });
  assert.equal(vips.length, 2);
  assert.equal(vips[0].customerName, 'Rohan Kapoor');
  assert.equal(vips[0].tier, 'Obsidian VIP');
  assert.equal(vips[0].rank, 1);
  assert.equal(vips[1].totalSpend, 5000);
  const csv = customersToCsv(vips);
  assert.ok(csv.includes('Rohan Kapoor'));
  assert.ok(csv.includes('Obsidian VIP'));

  const ordersCsv = ordersToCsv(orders);
  assert.ok(ordersCsv.includes('ZEV-1'));
  assert.ok(ordersCsv.includes('500gsm Heavyweight Hoodie (L) x1'));
});

test('getRemainingCountdown and abandoned cart WhatsApp message work deterministically', () => {
  const now = new Date('2026-12-01T00:00:00.000Z').getTime();
  const res = getRemainingCountdown('2026-12-02T01:02:03.000Z', now);
  assert.equal(res.expired, false);
  assert.equal(res.days, 1);
  assert.equal(res.hours, 1);
  assert.equal(res.minutes, 2);
  assert.equal(res.seconds, 3);

  const msg = buildAbandonedCartWhatsAppMessage(
    [
      {
        productId: 'p1',
        name: 'Obsidian Suit',
        price: 12999,
        image: '/x.jpg',
        category: 'suits',
        size: '40',
        color: 'Black',
        quantity: 1,
      },
    ],
    12999
  );
  assert.ok(msg.includes('Obsidian Suit'));
  assert.ok(msg.includes('Cash on Delivery'));
});
