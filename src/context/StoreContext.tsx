import type { ReactNode } from 'react';
import { useSession } from '@/src/context/SessionContext';
import { StoreHydrationBridge } from '@/src/context/StoreHydrationBridge';
import { SalesProvider } from '@/src/context/SalesContext';

export function StoreProvider({ children }: { children: ReactNode }) {
  const { currentUser: user, deviceBinding } = useSession();
  const scope =
    user && deviceBinding
      ? [user.storeId, deviceBinding.deviceId, user.id, user.role].join(':')
      : '';
  return (
    <StoreHydrationBridge key={scope} scope={scope}>
      <SalesProvider>{children}</SalesProvider>
    </StoreHydrationBridge>
  );
}
