export type JobSearchStatus = {
  explainer_seen: boolean;
  has_career_direction: boolean;
};

export type JobSearchLink = {
  title: string;
  place: string;
  url: string;
};

export type JobSearchSuggestion = {
  type: "job_search";
  job_search_id: string;
  titles: string[];
  places: string[];
  searches: JobSearchLink[];
};

export type JobSearchMessage = {
  id?: string;
  role: "user" | "assistant";
  content: string;
  suggestion: JobSearchSuggestion | null;
  isError?: boolean;
};
