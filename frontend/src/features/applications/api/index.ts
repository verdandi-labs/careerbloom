import { api } from "@/lib/api";
import type {
  Application,
  ApplicationCreateInput,
  ApplicationCreateResponse,
  ApplicationUpdateInput,
} from "../types";

export function listApplications(): Promise<Application[]> {
  return api<Application[]>("/applications");
}

export function createApplication(
  input: ApplicationCreateInput,
): Promise<ApplicationCreateResponse> {
  return api<ApplicationCreateResponse>("/applications", {
    method: "POST",
    json: input,
  });
}

export function updateApplication(
  applicationId: string,
  updates: ApplicationUpdateInput,
): Promise<Application> {
  return api<Application>(`/applications/${applicationId}`, {
    method: "PATCH",
    json: updates,
  });
}

export function deleteApplication(
  applicationId: string,
): Promise<{ ok: boolean }> {
  return api<{ ok: boolean }>(`/applications/${applicationId}`, {
    method: "DELETE",
  });
}
