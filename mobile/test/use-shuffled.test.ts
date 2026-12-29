import { renderHook } from "@testing-library/react-native";
import { useShuffled } from "../src/components/use-shuffled";

test("choices are shuffled once, and each keeps its own index", async () => {
  const random = jest.spyOn(Math, "random").mockReturnValue(0);
  const { result, rerender } = await renderHook(() => useShuffled(["is", "are", "am"]));
  const first = result.current;
  expect(first).toEqual([
    { option: "are", index: 1 },
    { option: "am", index: 2 },
    { option: "is", index: 0 },
  ]);
  random.mockReturnValue(0.99);
  await rerender(undefined);
  expect(result.current).toBe(first);
  random.mockRestore();
});
