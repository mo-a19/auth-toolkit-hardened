"use client";

import { useSyncExternalStore } from "react";

const never = () => () => {};

/** False on the server and during the first render, then true. */
export const useIsClient = () => useSyncExternalStore(never, () => true, () => false);
