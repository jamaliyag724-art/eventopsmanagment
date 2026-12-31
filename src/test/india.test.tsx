import { render, screen, fireEvent } from "@testing-library/react";
import { it, expect } from "vitest";
import { Budget, Journey } from "@/components/eventops/india";
import { Language } from "@/components/eventops/language";
import { ProductPreview } from "@/components/eventops/public-product-preview";
it("keeps the sample rupee allocation within budget", () => {
  render(<Budget />);
  const sliders = screen.getAllByRole("slider");
  fireEvent.change(sliders[0]!, { target: { value: "20" } });
  expect(screen.getByRole("status")).toHaveTextContent("₹1,00,000");
  fireEvent.change(sliders[1]!, { target: { value: "70" } });
  expect(sliders[1]).toHaveValue("35");
  expect(screen.getByRole("status")).toHaveTextContent("₹0");
});
it("switches language without losing the selected stage", () => {
  render(
    <>
      <Language />
      <Journey />
    </>,
  );
  fireEvent.click(screen.getByText("योजना"));
  fireEvent.click(screen.getByText("हिन्दी"));
  expect(screen.getByText("बजट और स्थल तय करें।")).toBeInTheDocument();
  fireEvent.click(screen.getByText("English"));
  expect(screen.getByText("Set a budget and choose a venue.")).toBeInTheDocument();
});
it("pauses for a manually selected festival and changes its task and budget", () => {
  render(<ProductPreview />);
  fireEvent.change(screen.getByRole("combobox"), { target: { value: "1" } });
  expect(screen.getByText("Book garba ensemble")).toBeInTheDocument();
  expect(screen.getByRole("combobox")).toHaveValue("1");
  fireEvent.click(screen.getByText("Finance"));
  expect(screen.getByText("₹3.76L")).toBeInTheDocument();
});
