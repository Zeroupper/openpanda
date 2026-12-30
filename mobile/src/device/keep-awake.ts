import { requireOptionalNativeModule } from "expo";

type KeepAwake = Record<"activate" | "deactivate", (tag: string) => Promise<void>>;

/** Comes with expo itself. */
const native = requireOptionalNativeModule<KeepAwake>("ExpoKeepAwake");
let holds = 0;

/** Keeps the screen on until the returned function is called: nobody touches it
 * while they talk, or wait for a download. */
export function keepAwake(): () => void {
  const ignore = () => {};
  const tag = `hold-${++holds}`; // Another one may still need it.
  native?.activate(tag).catch(ignore);
  return () => void native?.deactivate(tag).catch(ignore);
}
