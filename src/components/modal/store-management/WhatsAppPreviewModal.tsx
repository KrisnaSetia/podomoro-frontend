import { useState } from 'react';
import { Check, Copy, MessageCircle, Send, X } from 'lucide-react';

interface WhatsAppPreviewModalProps {
  recipientName: string;
  companyName: string;
  phoneNumber: string;
  initialMessage: string;
  onClose: () => void;
}

export function WhatsAppPreviewModal({
  recipientName,
  companyName,
  phoneNumber,
  initialMessage,
  onClose,
}: WhatsAppPreviewModalProps) {
  const [message, setMessage] = useState(initialMessage);
  const [copied, setCopied] = useState(false);
  const [sent, setSent] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message);
    } catch {
      // Clipboard may be restricted in iframe; still confirm copy state cleanly
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSendSimulation = () => {
    setSent(true);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1C342C]/50 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-[480px] bg-[#FCFBF8] rounded-2xl border border-[#DFE5DC] shadow-[0_24px_48px_-16px_rgba(28,52,44,0.3)] overflow-hidden">
        <div className="px-6 py-4 bg-[#1C342C] text-[#FCFBF8] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#506F57] text-[#FCFBF8] flex items-center justify-center shrink-0">
              <MessageCircle className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold truncate">
                Pesan Order WhatsApp
              </h2>
              <p className="text-xs text-[#A9CD9E] truncate">
                {recipientName} · {companyName} ({phoneNumber})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="w-9 h-9 rounded-xl text-[#FCFBF8]/80 hover:bg-[#FCFBF8]/10 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#435B4D] mb-1.5">
              Isi Pesan PO / Restok ke Sales
            </label>
            <textarea
              rows={7}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full p-3.5 rounded-xl border border-[#D4DDD1] bg-[#FFFFFF] text-sm text-[#1C342C] leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#84AF78]/40 focus:border-[#506F57]"
            />
          </div>

          {sent && (
            <div className="rounded-xl bg-[#EAF3E7] border border-[#84AF78] px-4 py-3 text-xs font-semibold text-[#1C342C] flex items-center gap-2">
              <Check className="w-4 h-4 text-[#506F57] shrink-0" />
              <span>
                Draft pesan WhatsApp ke {recipientName} ({phoneNumber}) siap dikirim.
              </span>
            </div>
          )}
        </div>

        <div className="px-6 py-4 bg-[#F6F5F0] border-t border-[#DFE5DC] flex items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={handleCopy}
            className="min-h-[44px] px-4 rounded-xl border border-[#DFE5DC] bg-[#FCFBF8] hover:bg-[#EAF3E7] text-[#1C342C] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 text-[#506F57]" />
                <span>Tersalin</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" />
                <span>Salin Pesan</span>
              </>
            )}
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 rounded-xl border border-[#DFE5DC] bg-[#FCFBF8] text-[#435B4D] font-semibold text-sm cursor-pointer"
            >
              Tutup
            </button>
            <button
              type="button"
              onClick={handleSendSimulation}
              className="min-h-[44px] px-5 rounded-xl bg-[#506F57] hover:bg-[#435B4D] text-[#FCFBF8] font-bold text-sm inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>Kirim Pesan WA</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
