import * as Notifications from "expo-notifications";
import { pushPhone } from "../src/device/push";

jest.mock("expo-notifications", () => ({
  requestPermissionsAsync: jest.fn(async () => ({ granted: false })),
  getPermissionsAsync: jest.fn(async () => ({ granted: false })),
}));

test("asks for permission once, and looks again every time", async () => {
  await pushPhone();
  expect(await pushPhone()).toEqual({ token: "", words: {} });
  expect(Notifications.requestPermissionsAsync).toHaveBeenCalledTimes(1);
  expect(Notifications.getPermissionsAsync).toHaveBeenCalledTimes(2);
});
