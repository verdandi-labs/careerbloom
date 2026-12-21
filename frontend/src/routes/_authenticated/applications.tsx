import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/applications")({
  head: () => ({ meta: [{ title: "Applications · careerBloom" }] }),
});
