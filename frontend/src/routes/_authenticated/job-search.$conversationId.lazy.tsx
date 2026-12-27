import { createLazyFileRoute } from "@tanstack/react-router";
import { JobSearchConversationScreen } from "@/features/job-search";

export const Route = createLazyFileRoute(
  "/_authenticated/job-search/$conversationId",
)({
  component: ConversationPage,
});

function ConversationPage() {
  const { conversationId } = Route.useParams();
  return <JobSearchConversationScreen conversationId={conversationId} />;
}
