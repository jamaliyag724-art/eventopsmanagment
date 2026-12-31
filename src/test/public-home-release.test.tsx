import { render, screen, fireEvent, within } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import type { AnchorHTMLAttributes } from "react";

vi.mock("@tanstack/react-router", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@tanstack/react-router")>();
  return {
    ...actual,
    Link: ({ to, ...props }: AnchorHTMLAttributes<HTMLAnchorElement> & { to: string }) => (
      <a {...props} href={to} />
    ),
  };
});

import { PublicHome } from "@/components/eventops/public-site";

describe("Public homepage release", () => {
  it("renders one hero image and navigates the showcase without automatic motion", () => {
    render(<PublicHome />);
    const carousel = screen.getByRole("region", { name: "Utsav event formats showcase" });
    expect(within(carousel).getAllByRole("img")).toHaveLength(1);
    expect(within(carousel).getByRole("img")).toHaveAttribute("src", "/utsav-conference.webp");
    fireEvent.click(within(carousel).getByRole("button", { name: "Next event format" }));
    expect(within(carousel).getAllByRole("img")).toHaveLength(1);
    expect(within(carousel).getByRole("img")).toHaveAttribute("src", "/utsav-wedding.webp");
    fireEvent.click(within(carousel).getByRole("button", { name: "Previous event format" }));
    expect(within(carousel).getByRole("img")).toHaveAttribute("src", "/utsav-conference.webp");
  });

  it("provides keyboard navigation and visible demo expectations", () => {
    render(<PublicHome />);
    expect(screen.getByRole("link", { name: "Skip to content" })).toHaveAttribute(
      "href",
      "#public-main",
    );
    expect(screen.getByRole("main")).toHaveAttribute("id", "public-main");
    const open = screen.getByRole("button", { name: "Open navigation" });
    fireEvent.click(open);
    expect(screen.getByRole("navigation", { name: "Mobile navigation" })).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("navigation", { name: "Mobile navigation" })).not.toBeInTheDocument();
    expect(open).toHaveFocus();
    expect(screen.getByText("Does the demo charge money?")).toBeInTheDocument();
  });
});
