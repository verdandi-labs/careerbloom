import { createLazyFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { errorMessage } from "@/lib/api";
import { getOrCreateCareerDirection } from "@/lib/chat";

export const Route = createLazyFileRoute("/_authenticated/career-direction/")({
  component: CareerDirectionIndex,
});

function CareerDirectionIndex() {
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    (async () => {
      try {
        const id = await getOrCreateCareerDirection();
        if (id)
          navigate({
            to: "/career-direction/$conversationId",
            params: { conversationId: id },
            replace: true,
          });
      } catch (e) {
        setError(
          errorMessage(
            e,
            "Couldn't open your career direction, please try again",
          ),
        );
      }
    })();
  }, [navigate]);

  return (
    <section className="glass grid place-items-center p-10 text-sm text-foreground/60">
      {error || "Opening your career direction…"}
    </section>
  );
}
