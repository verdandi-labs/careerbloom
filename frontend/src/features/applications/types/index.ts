export type ApplicationStatus =
  "applied" | "contacted" | "interview" | "closed";

export type ApplicationTab = "all" | ApplicationStatus;

export type Application = {
  application_id: string;
  job_title: string;
  company_name: string;
  status: ApplicationStatus;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export type ApplicationCreateInput = {
  job_title: string;
  company_name: string;
  status: ApplicationStatus;
  notes: string | null;
};

export type ApplicationUpdateInput = {
  job_title?: string;
  company_name?: string;
  status?: ApplicationStatus;
  notes?: string | null;
};

export type ApplicationCreateResponse = {
  created: boolean;
  application_id?: string;
};
