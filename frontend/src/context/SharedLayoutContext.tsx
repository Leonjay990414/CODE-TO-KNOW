import React, { createContext, useContext } from 'react';

interface SharedLayoutContextValue {
  hasShellNavbar: boolean;
  hasShellProfileModal: boolean;
}

const SharedLayoutContext = createContext<SharedLayoutContextValue>({
  hasShellNavbar: false,
  hasShellProfileModal: false,
});

export const SharedLayoutProvider: React.FC<{
  hasShellNavbar?: boolean;
  hasShellProfileModal?: boolean;
  children: React.ReactNode;
}> = ({ hasShellNavbar = true, hasShellProfileModal = false, children }) => {
  return (
    <SharedLayoutContext.Provider value={{ hasShellNavbar, hasShellProfileModal }}>
      {children}
    </SharedLayoutContext.Provider>
  );
};

export const useSharedLayout = (): SharedLayoutContextValue => useContext(SharedLayoutContext);
