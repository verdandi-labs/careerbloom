import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute(
  "/_authenticated/career-direction/$conversationId",
)({
  head: () => ({ meta: [{ title: "My Career Direction · careerBloom" }] }),
});
