"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createApiClient,
  useAuthStore,
  ToastProvider,
  ToastViewport,
} from "@eaf/react-ui-kit";
import { useState } from "react";
import "./globals.css";

// Initialize the API client once on the client side
if (typeof window !== "undefined") {
  createApiClient({
    baseUrl: process.env.NEXT_PUBLIC_API_BASE_URL || "",
    getAccessToken: () => useAuthStore.getState().accessToken,
    getRefreshToken: () => useAuthStore.getState().refreshToken,
    onTokenRefreshed: (tokens) => useAuthStore.getState().refresh(tokens),
    onAuthError: () => {
      useAuthStore.getState().logout();
      window.location.href = "/login";
    },
  });
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 5 * 60 * 1000,
            retry: 1,
            refetchOnWindowFocus: false,
          },
        },
      })
  );

  return (
    <html lang="en">
      <body className="min-h-screen bg-gray-50 antialiased">
        <QueryClientProvider client={queryClient}>
          <ToastProvider>
            {children}
            <ToastViewport />
          </ToastProvider>
        </QueryClientProvider>
      </body>
    </html>
  );
}
