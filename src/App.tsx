import { ToastContainer } from "@/src/components/ToastContainer";
import { SessionProvider } from "@/src/context/SessionContext";
import { StoreProvider } from "@/src/context/StoreContext";
import { AppRouter } from "@/src/routes/AppRouter";
import { StoreHydrationBridge } from "@/src/context/StoreHydrationBridge";

export default function App() {
  return (
    <StoreProvider>
      <SessionProvider>
        <StoreHydrationBridge />
        <AppRouter />
        <ToastContainer />
      </SessionProvider>
    </StoreProvider>
  );
}
