import type { ReactNode } from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { MessagePayload } from "@/hooks/useChat";
import { SearchLinks } from "./SearchLinks";
import { toJobSearchMessage } from "../utils";
import type { JobSearchSuggestion } from "../types";

vi.mock("@tanstack/react-router", () => ({
  Link: ({
    to,
    children,
    ...props
  }: {
    to: string;
    children?: ReactNode;
    [key: string]: unknown;
  }) => (
    <a href={to} {...props}>
      {children}
    </a>
  ),
}));

const SEARCH_URL =
  "https://www.linkedin.com/jobs/search-results/?keywords=Software%20Developer%20Madrid&f_TPR=r86400";

function makeSuggestion(
  searches: JobSearchSuggestion["searches"],
): JobSearchSuggestion {
  return {
    type: "job_search",
    job_search_id: "11111111-1111-1111-1111-111111111111",
    titles: ["Software Developer"],
    places: ["Madrid"],
    searches,
  };
}

describe("SearchLinks", () => {
  it("renders the stored LinkedIn search label and safe link attributes", () => {
    render(
      <SearchLinks
        suggestion={makeSuggestion([
          {
            title: "Software Developer",
            place: "Madrid",
            url: SEARCH_URL,
          },
        ])}
      />,
    );

    const link = screen.getByRole("link", {
      name: /Software Developer · Madrid \(last 24 hours\)/,
    });
    expect(link).toHaveAttribute("href", SEARCH_URL);
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
    expect(screen.getByText(/Found a promising offer/)).toBeInTheDocument();
  });

  it("skips links that do not use the LinkedIn search results prefix", () => {
    render(
      <SearchLinks
        suggestion={makeSuggestion([
          {
            title: "Evil",
            place: "Madrid",
            url: "https://example.com/jobs/search-results/",
          },
          {
            title: "Software Developer",
            place: "Madrid",
            url: SEARCH_URL,
          },
        ])}
      />,
    );

    expect(
      screen.queryByRole("link", { name: /Evil/ }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("link", {
        name: /Software Developer · Madrid \(last 24 hours\)/,
      }),
    ).toBeInTheDocument();
  });

  it("renders nothing when every stored link is invalid", () => {
    const { container } = render(
      <SearchLinks
        suggestion={makeSuggestion([
          {
            title: "Software Developer",
            place: "Madrid",
            url: "javascript:alert(1)",
          },
        ])}
      />,
    );

    expect(container).toBeEmptyDOMElement();
  });

  it("renders links from a message reopened through toJobSearchMessage", () => {
    const suggestion = makeSuggestion([
      {
        title: "Software Developer",
        place: "Madrid",
        url: SEARCH_URL,
      },
    ]);
    const payload: MessagePayload = {
      id: "message-id",
      role: "assistant",
      content: "Here are your LinkedIn searches for the last 24 hours",
      suggestion,
    };

    const message = toJobSearchMessage(payload);
    expect(message.suggestion).not.toBeNull();
    if (!message.suggestion) throw new Error("Missing suggestion");

    render(<SearchLinks suggestion={message.suggestion} />);

    expect(
      screen.getByRole("link", {
        name: /Software Developer · Madrid \(last 24 hours\)/,
      }),
    ).toHaveAttribute("href", SEARCH_URL);
  });
});
