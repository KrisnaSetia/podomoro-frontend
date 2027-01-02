import { useSyncExternalStore } from 'react';
import type { BranchInfo } from '@/src/types/auth';
import type { ReceiptPaperSize, Transaction } from '@/src/types/pos';
import {
  formatCartItemQtyLabel,
  formatRupiah,
  isNominalBulkItem,
} from '@/src/utils/posHelpers';

interface SerialPortLike {
  readable: ReadableStream<Uint8Array> | null;
  writable: WritableStream<Uint8Array> | null;
  open: (options: { baudRate: number }) => Promise<void>;
  close: () => Promise<void>;
  getInfo?: () => { usbVendorId?: number; usbProductId?: number };
}

interface SerialNavigatorLike {
  getPorts: () => Promise<SerialPortLike[]>;
  requestPort: () => Promise<SerialPortLike>;
  addEventListener?: (
    type: 'disconnect' | 'connect',
    listener: (event: Event & { target?: unknown }) => void
  ) => void;
  removeEventListener?: (
    type: 'disconnect' | 'connect',
    listener: (event: Event & { target?: unknown }) => void
  ) => void;
}

export interface PosHardwareSnapshot {
  isSerialSupported: boolean;
  printerConnected: boolean;
  printerLabel: string;
  printerBusy: boolean;
  scannerActive: boolean;
  lastScannedAt: string | null;
}

function getSerialApi(): SerialNavigatorLike | null {
  if (typeof navigator === 'undefined') return null;
  const nav = navigator as Navigator & { serial?: SerialNavigatorLike };
  return nav.serial ?? null;
}

function formatPortLabel(port: SerialPortLike): string {
  const info = port.getInfo?.();
  if (info?.usbVendorId && info?.usbProductId) {
    const vid = info.usbVendorId.toString(16).toUpperCase().padStart(4, '0');
    const pid = info.usbProductId.toString(16).toUpperCase().padStart(4, '0');
    return `USB Serial (${vid}:${pid})`;
  }
  return 'Printer USB / Serial';
}

let activePort: SerialPortLike | null = null;
let listenersAttached = false;
let autoReconnectAttempted = false;

let snapshot: PosHardwareSnapshot = {
  isSerialSupported: Boolean(getSerialApi()),
  printerConnected: false,
  printerLabel: '',
  printerBusy: false,
  scannerActive: false,
  lastScannedAt: null,
};

const subscribers = new Set<() => void>();

function emit(patch: Partial<PosHardwareSnapshot>) {
  snapshot = { ...snapshot, ...patch };
  for (const listener of subscribers) listener();
}

// Deteksi pola input cepat khas HID Barcode Scanner (< 65ms antar karakter, min 4 karakter + Enter)
let scanBuffer = '';
let lastKeyTime = 0;

function handleGlobalKeyDown(event: KeyboardEvent) {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  const now = performance.now();
  const delta = now - lastKeyTime;

  if (event.key === 'Enter') {
    if (scanBuffer.length >= 4 && delta <= 120) {
      markScannerActive();
    }
    scanBuffer = '';
    lastKeyTime = 0;
    return;
  }

  if (event.key.length === 1) {
    if (lastKeyTime === 0 || delta <= 65) {
      scanBuffer += event.key;
    } else {
      scanBuffer = event.key;
    }
    lastKeyTime = now;
  } else {
    scanBuffer = '';
    lastKeyTime = 0;
  }
}

function handleSerialDisconnect(event: Event) {
  if (
    activePort &&
    (!event.target || (event.target as unknown) === activePort)
  ) {
    activePort = null;
    emit({
      printerConnected: false,
      printerLabel: '',
      printerBusy: false,
    });
  }
}

function attachRuntimeListeners() {
  if (listenersAttached || typeof window === 'undefined') return;
  listenersAttached = true;
  window.addEventListener('keydown', handleGlobalKeyDown, true);
  const serial = getSerialApi();
  serial?.addEventListener?.('disconnect', handleSerialDisconnect);
  void tryAutoReconnectSerialPrinter();
}

export function markScannerActive() {
  const nowStr = new Date().toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  emit({
    scannerActive: true,
    lastScannedAt: nowStr,
  });
}

export async function tryAutoReconnectSerialPrinter(): Promise<boolean> {
  if (autoReconnectAttempted || activePort) return Boolean(activePort);
  autoReconnectAttempted = true;
  const serial = getSerialApi();
  if (!serial) return false;

  try {
    const ports = await serial.getPorts();
    if (!ports.length) return false;
    const port = ports[0];
    if (!port.writable) {
      await port.open({ baudRate: 9600 });
    }
    activePort = port;
    emit({
      printerConnected: true,
      printerLabel: formatPortLabel(port),
    });
    return true;
  } catch {
    activePort = null;
    emit({ printerConnected: false, printerLabel: '' });
    return false;
  }
}

export async function connectSerialPrinter(baudRate = 9600): Promise<void> {
  const serial = getSerialApi();
  if (!serial) {
    throw new Error(
      'Browser ini belum mendukung Web Serial. Gunakan Google Chrome atau Microsoft Edge.'
    );
  }

  emit({ printerBusy: true });
  try {
    const port = await serial.requestPort();
    if (activePort && activePort !== port) {
      await activePort.close().catch(() => undefined);
    }
    if (!port.writable) {
      await port.open({ baudRate });
    }
    activePort = port;
    emit({
      printerConnected: true,
      printerLabel: formatPortLabel(port),
      printerBusy: false,
    });
  } catch (error) {
    emit({ printerBusy: false });
    if (error instanceof DOMException && error.name === 'NotFoundError') {
      throw new Error('Pemilihan port printer dibatalkan.');
    }
    throw new Error(
      error instanceof Error
        ? error.message
        : 'Gagal menghubungkan printer USB / Serial.'
    );
  }
}

export async function disconnectSerialPrinter(): Promise<void> {
  const port = activePort;
  activePort = null;
  emit({
    printerConnected: false,
    printerLabel: '',
    printerBusy: false,
  });
  if (port) {
    await port.close().catch(() => undefined);
  }
}

async function writeEscPosBytes(data: Uint8Array): Promise<void> {
  if (!activePort || !activePort.writable) {
    activePort = null;
    emit({ printerConnected: false, printerLabel: '' });
    throw new Error(
      'Printer thermal belum terhubung. Hubungkan printer USB / Serial melalui Pengaturan Perangkat.'
    );
  }

  emit({ printerBusy: true });
  const writer = activePort.writable.getWriter();
  try {
    await writer.write(data);
  } catch (error) {
    activePort = null;
    emit({ printerConnected: false, printerLabel: '' });
    throw new Error(
      error instanceof Error
        ? `Koneksi printer terputus saat mencetak: ${error.message}`
        : 'Koneksi printer terputus saat mencetak.'
    );
  } finally {
    writer.releaseLock();
    emit({ printerBusy: false });
  }
}

// ============================================================================
// ESC/POS Receipt Encoder (58mm = 32 chars, 80mm = 48 chars)
// ============================================================================

const ESC = 0x1b;
const GS = 0x1d;

function sanitizeAscii(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function formatLineColumns(left: string, right: string, width: number): string {
  const l = sanitizeAscii(left);
  const r = sanitizeAscii(right);
  if (l.length + r.length + 1 <= width) {
    return l + ' '.repeat(width - l.length - r.length) + r;
  }
  const maxLeft = Math.max(4, width - r.length - 1);
  return `${l.slice(0, maxLeft)} ${r}`;
}

class EscPosBuilder {
  private chunks: number[] = [];
  private encoder = new TextEncoder();

  init() {
    this.chunks.push(ESC, 0x40);
    return this;
  }

  align(mode: 'left' | 'center' | 'right') {
    const code = mode === 'center' ? 1 : mode === 'right' ? 2 : 0;
    this.chunks.push(ESC, 0x61, code);
    return this;
  }

  bold(on: boolean) {
    this.chunks.push(ESC, 0x45, on ? 1 : 0);
    return this;
  }

  line(text = '') {
    const encoded = this.encoder.encode(sanitizeAscii(text) + '\n');
    for (const byte of encoded) this.chunks.push(byte);
    return this;
  }

  divider(width: number, char = '-') {
    return this.line(char.repeat(width));
  }

  feedAndCut() {
    this.chunks.push(ESC, 0x64, 4);
    this.chunks.push(GS, 0x56, 66, 3);
    return this;
  }

  build(): Uint8Array {
    return new Uint8Array(this.chunks);
  }
}

export async function printTestReceipt(params: {
  storeName: string;
  branchName: string;
  paperSize: ReceiptPaperSize;
}): Promise<void> {
  const width = params.paperSize === '80mm' ? 48 : 32;
  const now = new Date().toLocaleString('id-ID');
  const bytes = new EscPosBuilder()
    .init()
    .align('center')
    .bold(true)
    .line(params.storeName)
    .bold(false)
    .line(params.branchName)
    .divider(width)
    .bold(true)
    .line('TES CETAK PRINTER THERMAL')
    .bold(false)
    .align('left')
    .line(formatLineColumns('Kertas', params.paperSize, width))
    .line(formatLineColumns('Waktu', now, width))
    .line(formatLineColumns('Status', 'OK', width))
    .divider(width)
    .align('center')
    .line('Printer terhubung dengan baik')
    .feedAndCut()
    .build();

  await writeEscPosBytes(bytes);
}

export async function printTransactionReceipt(params: {
  transaction: Transaction;
  storeName: string;
  branchInfo: BranchInfo;
  paperSize: ReceiptPaperSize;
  headerNote?: string;
  footerNote?: string;
  bannerLabel?: string;
}): Promise<void> {
  const { transaction, storeName, branchInfo, paperSize, headerNote, footerNote, bannerLabel } =
    params;
  const width = paperSize === '80mm' ? 48 : 32;
  const b = new EscPosBuilder().init();

  b.align('center').bold(true).line(storeName).bold(false);
  if (branchInfo.name) b.line(branchInfo.name);
  if (branchInfo.address) b.line(branchInfo.address);
  if (headerNote?.trim()) b.line(headerNote.trim());
  if (bannerLabel) {
    b.divider(width, '=').bold(true).line(bannerLabel).bold(false);
  }

  b.divider(width)
    .align('left')
    .line(formatLineColumns('Nota', transaction.receiptNumber, width))
    .line(formatLineColumns('Tanggal', transaction.createdAt, width))
    .line(formatLineColumns('Kasir', transaction.cashierName, width));
  if (transaction.customer?.name) {
    b.line(formatLineColumns('Pelanggan', transaction.customer.name, width));
  }
  b.divider(width);

  for (const item of transaction.items) {
    const qtyLabel = formatCartItemQtyLabel(item);
    const isNominal = isNominalBulkItem(item);
    const lineTotal =
      isNominal && item.nominalAmount
        ? Math.round(item.nominalAmount)
        : Math.round(item.qty * item.unitPrice);
    b.bold(true).line(item.name).bold(false);
    b.line(
      formatLineColumns(
        isNominal ? qtyLabel : `${qtyLabel} x ${formatRupiah(item.unitPrice)}`,
        formatRupiah(lineTotal),
        width
      )
    );
  }

  b.divider(width)
    .line(formatLineColumns('Subtotal', formatRupiah(transaction.subtotal), width));
  if (transaction.discountAmount > 0) {
    b.line(
      formatLineColumns(
        transaction.discountLabel || 'Diskon',
        `-${formatRupiah(transaction.discountAmount)}`,
        width
      )
    );
  }
  b.bold(true)
    .line(formatLineColumns('TOTAL', formatRupiah(transaction.total), width))
    .bold(false)
    .line(
      formatLineColumns(
        transaction.paymentMethod === 'tunai' ? 'Bayar (Tunai)' : 'Transfer / QRIS',
        formatRupiah(transaction.amountPaid),
        width
      )
    )
    .line(formatLineColumns('Kembalian', formatRupiah(transaction.changeAmount), width))
    .divider(width)
    .align('center')
    .line(footerNote?.trim() || 'Terima kasih atas kunjungan Anda')
    .feedAndCut();

  await writeEscPosBytes(b.build());
}

function subscribe(listener: () => void) {
  attachRuntimeListeners();
  subscribers.add(listener);
  return () => {
    subscribers.delete(listener);
  };
}

function getSnapshot(): PosHardwareSnapshot {
  return snapshot;
}

export function usePosHardware(): PosHardwareSnapshot {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
