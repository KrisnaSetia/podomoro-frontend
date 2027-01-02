import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Building2,
  Clock,
  Copy,
  Crown,
  KeyRound,
  MonitorSmartphone,
  Plus,
  Trash2,
  Unplug,
} from "lucide-react";
import { DataTable, type DataTableColumn } from "@/src/components/DataTable";
import { SkeletonBlock } from "@/src/components/LoadingState";
import { SelectDropdown } from "@/src/components/SelectDropdown";
import { useSession } from "@/src/context/SessionContext";
import { useSettings } from "@/src/context/SettingsContext";
import { useUiFeedback } from "@/src/context/UiFeedbackContext";
import {
  isActivationCodeValid,
  OWNER_PERSONAL_DEVICE_LIMIT,
} from "@/src/domain/rbac";
import {
  createActivationCodeApi,
  deleteActivationCodeApi,
  listActivationCodesApi,
  listDevicesApi,
  revokeDeviceApi,
} from "@/src/services/authService";
import type {
  BoundDevice,
  BranchId,
  DeviceActivationCode,
} from "@/src/types/auth";

function toEpochMs(value: number | string | null | undefined): number {
  if (typeof value === "number") return value;
  if (typeof value === "string") {
    const parsed = Date.parse(value);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  return 0;
}

function normalizeActivationCode(
  raw: DeviceActivationCode,
): DeviceActivationCode {
  return {
    ...raw,
    createdAt: toEpochMs(raw.createdAt as number | string),
    expiresAt: toEpochMs(raw.expiresAt as number | string),
    usedAt: raw.usedAt ? toEpochMs(raw.usedAt as number | string) : null,
  };
}

function formatCountdown(msRemaining: number): string {
  const totalSec = Math.max(0, Math.floor(msRemaining / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function SettingsDevicesPage() {
  const { currentUser, deviceBinding, getBranchPosLock, unbindDevice } =
    useSession();
  const { activeBranches, getBranchInfo } = useSettings();
  const { showToast, openConfirmDialog } = useUiFeedback();

  const [devices, setDevices] = useState<BoundDevice[]>([]);
  const [ownerPersonalCount, setOwnerPersonalCount] = useState(0);
  const [ownerPersonalLimit, setOwnerPersonalLimit] = useState(
    OWNER_PERSONAL_DEVICE_LIMIT,
  );
  const [activationCodes, setActivationCodes] = useState<
    DeviceActivationCode[]
  >([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);

  const [selectedBranchId, setSelectedBranchId] = useState<BranchId>(
    () => activeBranches[0]?.id ?? "",
  );
  const [deviceLabel, setDeviceLabel] = useState("");
  const [branchFilter, setBranchFilter] = useState<string>("ALL");
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!selectedBranchId && activeBranches[0]?.id) {
      setSelectedBranchId(activeBranches[0].id);
    }
  }, [activeBranches, selectedBranchId]);

  const fetchDevicesAndCodes = useCallback(async () => {
    setIsLoading(true);
    try {
      const [devicesRes, codesRes] = await Promise.all([
        listDevicesApi(),
        listActivationCodesApi(),
      ]);
      setDevices(devicesRes.devices);
      setOwnerPersonalCount(devicesRes.ownerPersonalDevicesActive);
      setOwnerPersonalLimit(
        devicesRes.ownerPersonalDevicesLimit || OWNER_PERSONAL_DEVICE_LIMIT,
      );
      setActivationCodes(codesRes.map(normalizeActivationCode));
    } catch (err: unknown) {
      showToast(
        "error",
        err instanceof Error
          ? err.message
          : "Gagal memuat daftar perangkat dari server.",
      );
    } finally {
      setIsLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void fetchDevicesAndCodes();
  }, [fetchDevicesAndCodes]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const activeCodes = useMemo(
    () => activationCodes.filter((c) => isActivationCodeValid(c, now).ok),
    [activationCodes, now],
  );

  const filteredDevices = useMemo(() => {
    if (branchFilter === "ALL") return devices;
    if (branchFilter === "OWNER_PERSONAL") {
      return devices.filter((d) => d.deviceType === "owner_personal");
    }
    return devices.filter((d) => d.branchId === branchFilter);
  }, [devices, branchFilter]);

  const handleGenerateCode = async () => {
    if (!currentUser || !selectedBranchId) {
      showToast("error", "Pilih cabang tujuan terlebih dahulu.");
      return;
    }
    setIsGenerating(true);
    try {
      const created = await createActivationCodeApi({
        branchId: selectedBranchId,
        deviceLabel: deviceLabel.trim() || undefined,
      });
      setActivationCodes((prev) => [normalizeActivationCode(created), ...prev]);
      setDeviceLabel("");
      showToast(
        "success",
        `Kode aktivasi ${created.code} dibuat (berlaku 10 menit).`,
      );
    } catch (err: unknown) {
      showToast(
        "error",
        err instanceof Error ? err.message : "Gagal membuat kode aktivasi.",
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCancelCode = async (id: string) => {
    try {
      await deleteActivationCodeApi(id);
      setActivationCodes((prev) => prev.filter((c) => c.id !== id));
      showToast("info", "Kode aktivasi dibatalkan.");
    } catch (err: unknown) {
      showToast(
        "error",
        err instanceof Error ? err.message : "Gagal membatalkan kode aktivasi.",
      );
    }
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      showToast("success", `Kode ${code} disalin ke clipboard.`);
    } catch {
      showToast("info", `Kode aktivasi: ${code}`);
    }
  };

  const handleRevokeDevice = (device: BoundDevice) => {
    const isSelf = deviceBinding?.deviceId === device.id;
    openConfirmDialog({
      title: "Putus Koneksi Perangkat?",
      message: isSelf
        ? `Perangkat ini ("${device.name}") akan langsung diputus dari toko dan kembali ke halaman Welcome.`
        : `Perangkat "${device.name}" (${getBranchInfo(device.branchId).name}) akan diputus dari jarak jauh dan sesinya langsung hangus.`,
      confirmLabel: "Ya, Putus Koneksi",
      cancelLabel: "Batal",
      tone: "danger",
      onConfirm: () => {
        void revokeDeviceApi(device.id)
          .then(() => {
            showToast(
              "success",
              `Koneksi perangkat "${device.name}" berhasil diputus.`,
            );
            if (isSelf) {
              unbindDevice();
              return;
            }
            setDevices((prev) => prev.filter((d) => d.id !== device.id));
            if (device.deviceType === "owner_personal") {
              setOwnerPersonalCount((prev) => Math.max(0, prev - 1));
            }
          })
          .catch((err: unknown) => {
            showToast(
              "error",
              err instanceof Error ? err.message : "Gagal memutus perangkat.",
            );
          });
      },
    });
  };

  const columns = useMemo<DataTableColumn<BoundDevice>[]>(
    () => [
      {
        id: "name",
        header: "Perangkat",
        renderCell: (d) => {
          const isCurrent = deviceBinding?.deviceId === d.id;
          const isOwnerPersonal = d.deviceType === "owner_personal";
          return (
            <div>
              <div className="flex flex-wrap items-center gap-1.5">
                <p className="font-bold text-[#1C342C]">{d.name}</p>
                {isOwnerPersonal && (
                  <span className="px-2 py-0.5 rounded-full bg-[#EAF3E7] border border-[#A9CD9E] text-[#1C342C] text-[10px] font-bold inline-flex items-center gap-1">
                    <Crown className="w-3 h-3 text-[#506F57]" />
                    <span>Pribadi Owner</span>
                  </span>
                )}
                {isCurrent && (
                  <span className="px-2 py-0.5 rounded-full bg-[#1C342C] text-[#FCFBF8] text-[10px] font-bold">
                    Perangkat Ini
                  </span>
                )}
              </div>
              <p className="text-[11px] text-[#6F866C] mt-0.5">
                Diikat oleh: {d.boundByLabel}
              </p>
            </div>
          );
        },
      },
      {
        id: "branch",
        header: "Cabang",
        cellClassName: "text-xs font-semibold text-[#435B4D] whitespace-nowrap",
        renderCell: (d) =>
          d.deviceType === "owner_personal"
            ? `Semua Cabang (${getBranchInfo(d.branchId).shortCode})`
            : getBranchInfo(d.branchId).name,
      },
      {
        id: "lastActive",
        header: "Terakhir Aktif",
        cellClassName: "text-xs text-[#526B65] whitespace-nowrap tabular-nums",
        renderCell: (d) => formatDateTime(d.lastActiveAt),
      },
      {
        id: "session",
        header: "Status Sesi",
        cellClassName: "whitespace-nowrap",
        renderCell: (d) => {
          const posLock = getBranchPosLock(d.branchId);
          const holdsPos = posLock?.deviceId === d.id;
          if (holdsPos && posLock) {
            return (
              <span className="px-2.5 py-1 rounded-full bg-amber-100 border border-amber-300 text-amber-900 text-xs font-bold">
                Aktif di POS: {posLock.userName}
              </span>
            );
          }
          if (d.activeUserName) {
            return (
              <span className="px-2.5 py-1 rounded-full bg-[#EAF3E7] border border-[#A9CD9E] text-[#1C342C] text-xs font-bold">
                Masuk: {d.activeUserName}
              </span>
            );
          }
          return (
            <span className="px-2.5 py-1 rounded-full bg-[#EFEFE8] border border-[#DFE5DC] text-[#526B65] text-xs font-semibold">
              Siaga (Login Akun)
            </span>
          );
        },
      },
      {
        id: "action",
        header: "Aksi",
        align: "right",
        cellClassName: "text-right whitespace-nowrap",
        renderCell: (d) => (
          <button
            type="button"
            onClick={() => handleRevokeDevice(d)}
            className="min-h-[36px] px-3 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Unplug className="w-3.5 h-3.5" />
            <span>Putus Koneksi</span>
          </button>
        ),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [deviceBinding?.deviceId, getBranchInfo, getBranchPosLock],
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#1C342C]">
          Manajemen Perangkat ({devices.length})
        </h1>
        <p className="text-xs sm:text-sm text-[#526B65] mt-0.5">
          Buat kode aktivasi sekali pakai untuk kasir, pantau perangkat terikat
          per cabang, dan putus koneksi jarak jauh
        </p>
      </div>

      {/* Section 1: Generator Kode Aktivasi Sekali Pakai (10 Menit) */}
      <section className="rounded-2xl border border-[#DFE5DC] bg-[#FCFBF8] p-4 sm:p-6 space-y-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#EAF3E7] border border-[#A9CD9E] text-[#506F57] flex items-center justify-center shrink-0">
            <KeyRound className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-[#1C342C]">
              Kode Aktivasi Perangkat Sekali Pakai
            </h2>
            <p className="text-xs text-[#526B65]">
              Berlaku 10 menit untuk mendaftarkan perangkat baru
              tanpa email, password, dan MFA
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <div className="sm:col-span-5">
            <label className="block text-xs font-bold text-[#435B4D] mb-1">
              Cabang Tujuan
            </label>
            <SelectDropdown<BranchId>
              value={selectedBranchId}
              onChange={setSelectedBranchId}
              ariaLabel="Pilih cabang tujuan aktivasi"
              variant="surface"
              size="md"
              leadingIcon={<Building2 className="w-3.5 h-3.5" />}
              options={activeBranches.map((b) => ({
                value: b.id,
                label: b.name,
              }))}
              className="w-full"
              menuClassName="w-full"
            />
          </div>

          <div className="sm:col-span-4">
            <label
              htmlFor="new-device-label"
              className="block text-xs font-bold text-[#435B4D] mb-1"
            >
              Label Perangkat (Opsional)
            </label>
            <input
              id="new-device-label"
              type="text"
              value={deviceLabel}
              onChange={(e) => setDeviceLabel(e.target.value)}
              placeholder="Contoh: PC Kasir 2"
              className="w-full min-h-[40px] px-3.5 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-sm text-[#1C342C]"
            />
          </div>

          <div className="sm:col-span-3">
            <button
              type="button"
              disabled={isGenerating || !selectedBranchId}
              onClick={() => void handleGenerateCode()}
              className="w-full min-h-[40px] px-4 rounded-xl bg-[#1C342C] hover:bg-[#27443A] text-[#FCFBF8] text-xs font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{isGenerating ? "Membuat..." : "Buat Kode"}</span>
            </button>
          </div>
        </div>

        {activeCodes.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            {activeCodes.map((c) => {
              const branch = getBranchInfo(c.branchId);
              const remaining = c.expiresAt - now;
              return (
                <div
                  key={c.id}
                  className="rounded-xl border border-[#A9CD9E] bg-[#EAF3E7] p-3.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-base font-extrabold tracking-wider text-[#1C342C]">
                        {c.code}
                      </span>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FCFBF8] border border-[#A9CD9E] text-[10px] font-bold text-[#1C342C] tabular-nums">
                        <Clock className="w-3 h-3 text-[#506F57]" />
                        {formatCountdown(remaining)}
                      </span>
                    </div>
                    <p className="text-xs text-[#435B4D] truncate mt-1">
                      {branch.name}
                      {c.deviceLabel ? ` • ${c.deviceLabel}` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleCopyCode(c.code)}
                      title="Salin kode"
                      aria-label={`Salin kode ${c.code}`}
                      className="w-9 h-9 rounded-lg border border-[#A9CD9E] bg-[#FCFBF8] hover:bg-[#F6F5F0] text-[#1C342C] flex items-center justify-center cursor-pointer"
                    >
                      <Copy className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleCancelCode(c.id)}
                      title="Batalkan kode"
                      aria-label={`Batalkan kode ${c.code}`}
                      className="w-9 h-9 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Section 2: Daftar Perangkat Aktif */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <MonitorSmartphone className="w-5 h-5 text-[#506F57]" />
            <h2 className="text-base font-bold text-[#1C342C]">
              Daftar Perangkat Terikat ({filteredDevices.length})
            </h2>
            <span className="px-2.5 py-0.5 rounded-full bg-[#EAF3E7] border border-[#A9CD9E] text-[#1C342C] text-xs font-bold inline-flex items-center gap-1">
              <Crown className="w-3.5 h-3.5 text-[#506F57]" />
              <span>
                Perangkat Pribadi Owner: {ownerPersonalCount}/
                {ownerPersonalLimit}
              </span>
            </span>
          </div>

          <SelectDropdown<string>
            value={branchFilter}
            onChange={setBranchFilter}
            ariaLabel="Filter cabang perangkat"
            variant="surface"
            size="sm"
            options={[
              { value: "ALL", label: "Semua Perangkat" },
              { value: "OWNER_PERSONAL", label: "Perangkat Pribadi Owner" },
              ...activeBranches.map((b) => ({
                value: b.id,
                label: b.name,
              })),
            ]}
            className="w-full sm:w-[230px]"
            menuClassName="w-full sm:w-[230px]"
          />
        </div>

        {isLoading ? (
          <div
            role="status"
            aria-live="polite"
            className="rounded-2xl border border-[#DFE5DC] bg-[#FCFBF8] overflow-hidden"
          >
            <span className="sr-only">Memuat daftar perangkat...</span>
            <div className="hidden sm:grid grid-cols-12 gap-3 px-4 py-3 bg-[#F6F5F0] border-b border-[#DFE5DC]">
              <SkeletonBlock className="h-3 col-span-4" />
              <SkeletonBlock className="h-3 col-span-2" />
              <SkeletonBlock className="h-3 col-span-2" />
              <SkeletonBlock className="h-3 col-span-2" />
              <SkeletonBlock className="h-3 col-span-2" />
            </div>
            <div className="divide-y divide-[#E8ECE5]">
              {[0, 1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className="px-4 py-3.5 flex flex-wrap sm:grid sm:grid-cols-12 items-center gap-3"
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1 sm:col-span-4">
                    <SkeletonBlock className="w-8 h-8 rounded-lg shrink-0" />
                    <div className="space-y-1.5 flex-1 min-w-0">
                      <SkeletonBlock className="h-3.5 w-32 max-w-full" />
                      <SkeletonBlock className="h-2.5 w-24 max-w-full" />
                    </div>
                  </div>
                  <SkeletonBlock className="h-5 w-24 rounded-full sm:col-span-2" />
                  <SkeletonBlock className="h-5 w-20 rounded-full sm:col-span-2" />
                  <SkeletonBlock className="h-3.5 w-20 sm:col-span-2" />
                  <div className="sm:col-span-2 flex justify-end">
                    <SkeletonBlock className="h-8 w-24 rounded-lg" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <DataTable
            tableType="table-only"
            data={filteredDevices}
            columns={columns}
            getRowKey={(d) => d.id}
            emptyState={
              <div className="py-10 text-center text-sm text-[#526B65]">
                Belum ada perangkat terikat pada filter ini.
              </div>
            }
          />
        )}
      </section>
    </div>
  );
}
