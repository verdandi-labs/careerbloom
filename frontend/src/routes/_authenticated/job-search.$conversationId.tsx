import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute(
  "/_authenticated/job-search/$conversationId",
)({
  head: () => ({ meta: [{ title: "Job Search · careerBloom" }] }),
});
