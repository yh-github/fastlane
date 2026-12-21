import { useState, useEffect, useCallback } from 'react';
import {
  subscribeToPwaUpdates,
  checkForPwaUpdate,
  applyPwaUpdate,
} from '../pwa/registerServiceWorker';

export function usePwaUpdate() {
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [isChecking, setIsChecking] = useState(false);

  useEffect(() => {
    return subscribeToPwaUpdates(setUpdateAvailable);
  }, []);

  const checkForUpdates = useCallback(async () => {
    setIsChecking(true);
    try {
      return await checkForPwaUpdate(true);
    } finally {
      setIsChecking(false);
    }
  }, []);

  const applyUpdate = useCallback(() => {
    return applyPwaUpdate();
  }, []);

  return {
    updateAvailable,
    isChecking,
    checkForUpdates,
    applyUpdate,
  };
}
