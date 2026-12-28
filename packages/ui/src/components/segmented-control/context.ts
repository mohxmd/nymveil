import { createContext } from "svelte";

export interface SegmentedControlPicker {
  name: string;
  value: string;
  disabled: boolean;
}

export const [getPicker, setPicker] = createContext<SegmentedControlPicker>();
