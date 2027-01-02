import { useEffect } from "react";
import { Loader2 } from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { PurnaKasLogo } from "@/src/components/auth/PurnaKasLogo";
import { useUiFeedback } from "@/src/context/UiFeedbackContext";
import { supabase } from "@/src/services/supabaseClient";

export function SsoCallbackPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { showToast } = useUiFeedback();
  const storedIntent = window.sessionStorage.getItem("purnakas_oauth_intent");
  const intent =
    searchParams.get("intent") === "register" || storedIntent === "register"
      ? "register"
      : "login";

  useEffect(() => {
    let active = true;
    const targetPath =
      intent === "register" ? "/register?sso=1" : "/login?sso=1";

    const errorParam = searchParams.get("error_description");
    if (errorParam) {
      showToast("error", errorParam);
      navigate(intent === "register" ? "/register" : "/login", {
        replace: true,
      });
      return;
    }

    const resolveSession = async () => {
      const { data } = await supabase.auth.getSession();
      if (data.session && active) {
        navigate(targetPath, { replace: true });
      }
    };

    void resolveSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session && active) {
        navigate(targetPath, { replace: true });
      }
    });

    const timeout = window.setTimeout(() => {
      if (!active) return;
      showToast(
        "error",
        "Sesi Google OAuth tidak ditemukan. Silakan coba masuk kembali.",
      );
      navigate("/login", { replace: true });
    }, 6000);

    return () => {
      active = false;
      subscription.unsubscribe();
      window.clearTimeout(timeout);
    };
  }, [intent, navigate, searchParams, showToast]);

  return (
    <main className="min-h-screen w-full bg-[#F6F5F0] flex items-center justify-center p-4">
      <div
        role="status"
        aria-live="polite"
        className="bg-[#FCFBF8] border border-[#DFE5DC] rounded-2xl p-6 flex flex-col items-center gap-3 text-center max-w-[340px] w-full shadow-[0_14px_34px_-14px_rgba(28,52,44,0.12)]"
      >
        <PurnaKasLogo className="w-12 h-12" />
        <div className="inline-flex items-center gap-2 text-[#1C342C]">
          <Loader2
            className="w-4 h-4 text-[#506F57] animate-spin shrink-0"
            aria-hidden="true"
          />
          <p className="text-sm font-bold">
            Menyelesaikan autentikasi Google...
          </p>
        </div>
        <p className="text-xs text-[#526B65]">
          Mohon tunggu sebentar, Anda akan diarahkan ke halaman selanjutnya.
        </p>
      </div>
    </main>
  );
}
