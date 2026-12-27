import assert from 'node:assert/strict';
import test from 'node:test';
import { mapProductToBackendPayload, normalizeApiProduct } from '@/src/services/catalogService';
import { normalizeTransaction, toSaleDto } from '@/src/services/posService';
import { generateUuidV4 } from '@/src/utils/posHelpers';

const checkout = {
  branchId: 'c1',
  selectedCustomer: { id: 'buyer', phone: 'private' },
  pin: '123456',
  paymentMethod: 'tunai',
  amountPaid: 10000,
  discount: null,
  cartItems: [
    { name: 'Teh', productId: 'p1', unitId: 'u1', qty: 2, unitPrice: 5000, internalUnitCost: 3000 },
    { name: 'Baris nota lama', locked: true },
  ],
};

test('Antrean tunai hanya memuat baris baru dan data yang dibutuhkan server', () => {
  const id = generateUuidV4();
  assert.match(id, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
  const sale = JSON.parse(JSON.stringify(toSaleDto(checkout, id)));
  assert.deepEqual(sale, {
    id,
    branchId: 'c1',
    customerId: 'buyer',
    paymentMethod: 'tunai',
    amountPaid: 10000,
    discount: null,
    items: [{ itemName: 'Teh', productId: 'p1', unitId: 'u1', qty: 2, unitPrice: 5000 }],
  });
});

test('Transfer / QRIS ditolak sebelum dikirim atau dimasukkan ke antrean', () => {
  assert.throws(
    () => toSaleDto({ ...checkout, paymentMethod: 'transfer_qris' }, generateUuidV4()),
    /belum tersedia/
  );
});

test('Riwayat QRIS tetap terbaca dan memakai tanggal penjualan offline', () => {
  const receipt = normalizeTransaction(
    {
      paymentMethod: 'transfer_qris',
      customerId: 'buyer',
      createdAt: '2026-05-09T14:00:00',
      offlineCreatedAt: '2026-05-08T12:00:00',
      subtotal: '10000.00',
      discountAmount: '0',
      totalSavings: '0',
      total: '10000.00',
      amountPaid: '10000',
      changeAmount: '0',
      items: [
        {
          itemName: 'Teh',
          qty: '2',
          unitPrice: '5000',
          standardUnitPrice: '5000',
          baseUnitsPerQty: '1',
          returnedQty: '1',
        },
      ],
    },
    [checkout.selectedCustomer]
  );
  assert.equal(receipt.dateIso, '2026-05-08');
  assert.equal(receipt.paymentMethod, 'transfer_qris');
  assert.equal(receipt.total, 10000);
  assert.equal(receipt.customer.id, 'buyer');
  assert.equal(receipt.items[0].returnedQty, 1);
  assert.equal(receipt.items[0].qty, 2);
});

test('Stok dipisah per cabang dan varian, unit tetap terhubung setelah diurutkan', () => {
  const product = normalizeApiProduct(
    {
      id: 'p1',
      name: 'Teh',
      categoryId: 'drink',
      hasVariants: true,
      minStockBase: '2',
      units: [
        { id: 'u2', label: 'Dus', conversion: '12', price: '51000' },
        { id: 'u1', label: 'Botol', conversion: '1', price: '5000' },
      ],
      variants: [{ id: 'v1', variantName: 'Hijau', unitId: 'u2', price: '50000' }],
    },
    [
      { productId: 'p1', branchId: 'c1', variantName: 'Hijau', qtyBase: '12' },
      { productId: 'p1', branchId: 'c1', variantName: 'Hitam', qtyBase: '4' },
      { productId: 'p1', branchId: 'c2', variantName: 'Hijau', qtyBase: '6' },
      { productId: 'p2', branchId: 'c1', qtyBase: '40' },
    ],
    [{ id: 'drink', name: 'Minuman' }]
  );
  assert.deepEqual(product.stockByBranch, { c1: 16, c2: 6 });
  assert.deepEqual(product.variantStockByBranch.Hijau, { c1: 12, c2: 6 });
  assert.equal(product.units[0].price, 5000);
  assert.equal(product.category, 'Minuman');
  const payload = mapProductToBackendPayload(product, 'drink');
  assert.equal(payload.units[payload.variants[0].unitIndex].id, 'u2');
});
