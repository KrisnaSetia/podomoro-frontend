import { useEffect } from "react";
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
      <div className="bg-[#FCFBF8] border border-[#DFE5DC] rounded-2xl p-6 flex flex-col items-center gap-3 text-center max-w-[340px] w-full">
        <PurnaKasLogo className="w-12 h-12" />
        <p className="text-sm font-bold text-[#1C342C]">
          Menyelesaikan autentikasi Google...
        </p>
        <p className="text-xs text-[#526B65]">
          Mohon tunggu sebentar, Anda akan diarahkan otomatis.
        </p>
      </div>
    </main>
  );
}
