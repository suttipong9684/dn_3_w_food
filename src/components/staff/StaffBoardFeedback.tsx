"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";

type StaffBoardFeedback = {
  showError: (message: string) => void;
  clearError: () => void;
};

const StaffBoardFeedbackContext =
  createContext<StaffBoardFeedback | null>(null);

export function StaffBoardFeedbackProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const showError = useCallback(
    (message: string) => setErrorMessage(message),
    [],
  );
  const clearError = useCallback(() => setErrorMessage(null), []);
  const value = useMemo(
    () => ({ showError, clearError }),
    [showError, clearError],
  );

  return (
    <StaffBoardFeedbackContext.Provider value={value}>
      {errorMessage ? (
        <p
          role="alert"
          className="mb-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
        >
          {errorMessage}
        </p>
      ) : null}
      {children}
    </StaffBoardFeedbackContext.Provider>
  );
}

export function useStaffBoardFeedback(): StaffBoardFeedback {
  const context = useContext(StaffBoardFeedbackContext);

  if (!context) {
    throw new Error(
      "useStaffBoardFeedback must be used within StaffBoardFeedbackProvider",
    );
  }

  return context;
}
