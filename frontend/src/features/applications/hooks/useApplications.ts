import { useQuery } from "@tanstack/react-query";
import { listApplications } from "../api";
import { APPLICATIONS_QUERY_KEY } from "../constants";

export function useApplications() {
  return useQuery({
    queryKey: APPLICATIONS_QUERY_KEY,
    queryFn: listApplications,
    retry: false,
  });
}
