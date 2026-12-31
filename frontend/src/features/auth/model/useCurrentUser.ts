"use client";

import { useQuery } from "@tanstack/react-query";
import { getCurrentUser } from "../api/authApi";
import { authQueryKeys } from "./authQueryKeys";

/** The signed-in user; null when signed out or when authentication is off. */
export function useCurrentUser() {
  return useQuery({ queryKey: authQueryKeys.me, queryFn: getCurrentUser });
}
