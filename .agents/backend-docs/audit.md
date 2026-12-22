# Audit & Fact-Check Log (`podomoro-be`)

Dokumen ini digunakan sebagai log pengecekan fakta (*fact-check*) setiap kali AI atau engineer menyelesaikan satu fase implementasi kode backend. Setiap entri wajib diverifikasi berdasarkan output eksekusi nyata (bukan asumsi).

---

## Checklist Audit Wajib Sebelum Merge / Selesai Fase
1. **Type-Check & Build**: `npm run typecheck` dan `npm run build` lolos 0 error.
2. **Automated Tests**: `npm test` seluruh unit & integration test lolos.
3. **Tenant Isolation Check**: Semua query DB menyertakan filter `store_id`.
4. **HPP Leak Check**: Tidak ada `cost_price`, `base_cost`, atau `internal_unit_cost` yang bocor pada response endpoint untuk role `kasir`.
5. **Auth & Revoke Check**: Endpoint terproteksi menolak token tanpa sesi (`401`), perangkat ter-revoke (`401 DEVICE_REVOKED`), dan role tidak berhak (`403 FORBIDDEN`).
6. **Secret Check**: Tidak ada credential/secret hardcoded di repo (`git grep` / scan `.env`).
7. **ACID & Idempotency Check**: Mutasi stok/transaksi berjalan dalam `db.transaction()` dan `sync-batch` aman jika dipanggil ulang dengan UUID yang sama.

---

## Log Pengecekan Fakta

| Tanggal | Fase / Scope | Klaim Perubahan | Verifikasi Nyata (Command & Hasil) | Temuan / Deviasi | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| *YYYY-MM-DD* | *Contoh: Fase 1 — Schema & Migrasi* | *22 tabel Drizzle dibuat & dimigrasi ke Postgres lokal* | *`npm run db:migrate` (exit 0), `npm run typecheck` (0 error), `GET /api/v1/health` (200)* | *Tidak ada* | `PASS` |
| *(Tambahkan baris baru setiap selesai fase)* | | | | | |
