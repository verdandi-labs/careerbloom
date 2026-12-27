import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/job-search")({
  head: () => ({ meta: [{ title: "Job Search · careerBloom" }] }),
});
