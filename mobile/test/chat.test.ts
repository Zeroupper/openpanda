import { chat, useLastAnswer } from "../src/ai/chat";

jest.mock("../src/data/api-key", () => ({ loadApiKey: () => "test" }));

const request = { name: "test", system: "", user: "", schema: {}, maxTokens: 10 };

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

test("cancelling stops the fetch, not just its callback", async () => {
  const controller = new AbortController();
  const post = jest.spyOn(globalThis, "fetch").mockImplementation(async (_, init) =>
    new Promise((_, reject) => init!.signal!.addEventListener("abort", () => reject(new Error()))),
  );
  const response = chat({ ...request, signal: controller.signal });
  controller.abort();
  expect(post.mock.lastCall![1]!.signal!.aborted).toBe(true);
  await expect(response).rejects.toBe(controller.signal.reason);
});

test("cancelling during backoff stops the next paid attempt", async () => {
  jest.useFakeTimers();
  const controller = new AbortController();
  const post = jest.spyOn(globalThis, "fetch").mockResolvedValue(new Response("", { status: 429 }));
  const response = chat({ ...request, signal: controller.signal });
  await jest.advanceTimersByTimeAsync(10);
  controller.abort();
  await expect(response).rejects.toBe(controller.signal.reason);
  expect(post).toHaveBeenCalledTimes(1);
});

test("the last answer is kept, so that it can be reported", async () => {
  const content = '```json\n{"say":"Hi"}\n```';
  jest
    .spyOn(globalThis, "fetch")
    .mockResolvedValue(Response.json({ choices: [{ message: { content } }] }));
  expect(await chat(request)).toEqual({ say: "Hi" });
  expect(useLastAnswer.getState().last?.answer.trim()).toBe('{"say":"Hi"}');
});
