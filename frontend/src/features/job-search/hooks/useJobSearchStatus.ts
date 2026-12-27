import { useQuery } from "@tanstack/react-query";
import { getJobSearchStatus } from "../api";

export const jobSearchStatusKey = ["job-search-status"] as const;

export function useJobSearchStatus() {
  return useQuery({
    queryKey: jobSearchStatusKey,
    queryFn: getJobSearchStatus,
    retry: false,
  });
}
