import { useState } from 'react';
import { ToastContainer } from '@/src/components/ToastContainer';
import { BranchSelectorModal } from '@/src/components/modal/home/BranchSelectorModal';
import { TopBar } from '@/src/components/top-bar/TopBar';
import { StoreProvider } from '@/src/context/StoreContext';
import { LoginPage } from '@/src/pages/auth/LoginPage';
import { ModuleSelectPage } from '@/src/pages/home/ModuleSelectPage';
import { PosPage } from '@/src/pages/pos/PosPage';
import { StoreManagementPage } from '@/src/pages/store-management/StoreManagementPage';
import type { ActiveModule, BranchId, UserAccount } from '@/src/types/auth';

function PodomoroAppShell() {
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(true);
  const [activeModule, setActiveModule] = useState<ActiveModule>('menu');
  const [activePosBranchId, setActivePosBranchId] = useState<BranchId>('C1');
  const [showBranchSelector, setShowBranchSelector] = useState<boolean>(false);

  const handleLoginSuccess = (user: UserAccount) => {
    setCurrentUser(user);
    setActiveModule('menu');
    setShowBranchSelector(false);
    if (user.branchId) {
      setActivePosBranchId(user.branchId);
    }
  };

  const handleLogout = () => {
    setCurrentUser(null);
    setActiveModule('menu');
    setShowBranchSelector(false);
  };

  const handleToggleOnline = () => {
    setIsOnline((prev) => {
      const nextOnline = !prev;
      if (!nextOnline && activeModule === 'management') {
        setActiveModule('menu');
      }
      return nextOnline;
    });
  };

  const handleSelectModule = (module: Exclude<ActiveModule, 'menu'>) => {
    if (!currentUser) return;

    if (module === 'pos') {
      setShowBranchSelector(true);
      return;
    }

    if (module === 'management' && isOnline && currentUser.role === 'admin') {
      setActiveModule('management');
    }
  };

  const handlePickPosBranch = (branchId: BranchId) => {
    setActivePosBranchId(branchId);
    setShowBranchSelector(false);
    setActiveModule('pos');
  };

  if (!currentUser) {
    return <LoginPage onLoginSuccess={handleLoginSuccess} />;
  }

  if (activeModule === 'pos') {
    return (
      <PosPage
        user={currentUser}
        activeBranchId={activePosBranchId}
        isOnline={isOnline}
        onChangeBranch={setActivePosBranchId}
        onBackToMenu={() => setActiveModule('menu')}
        onToggleOnline={handleToggleOnline}
        onLogout={handleLogout}
      />
    );
  }

  if (activeModule === 'management' && currentUser.role === 'admin') {
    return (
      <StoreManagementPage
        user={currentUser}
        isOnline={isOnline}
        onToggleOnline={handleToggleOnline}
        onBackToMenu={() => setActiveModule('menu')}
        onLogout={handleLogout}
      />
    );
  }

  return (
    <div className="min-h-screen w-full bg-[#F6F5F0] flex flex-col">
      <TopBar
        user={currentUser}
        isOnline={isOnline}
        onToggleOnline={handleToggleOnline}
        onLogout={handleLogout}
      />

      <ModuleSelectPage
        user={currentUser}
        isOnline={isOnline}
        onSelectModule={handleSelectModule}
      />

      {showBranchSelector && (
        <BranchSelectorModal
          defaultBranchId={currentUser.branchId}
          currentBranchId={activePosBranchId}
          onSelectBranch={handlePickPosBranch}
          onClose={() => setShowBranchSelector(false)}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <PodomoroAppShell />
      <ToastContainer />
    </StoreProvider>
  );
}
