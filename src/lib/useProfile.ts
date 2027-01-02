import { useQuery } from "@tanstack/react-query";
import { getProfile } from "./api";
import { useEmail } from "./auth";

export const profileKey = (email: string | null) => ["profile", email];

export const useProfile = (enabled = true) => {
  const email = useEmail();
  return useQuery({ queryKey: profileKey(email), queryFn: getProfile, enabled });
};
